import { createClient } from "https://esm.sh/@supabase/supabase-js@2.87.1";
import {
  RekognitionClient,
  CompareFacesCommand,
  DetectFacesCommand,
} from "https://esm.sh/@aws-sdk/client-rekognition@3.750.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Thresholds
const REVIEW_THRESHOLD = 80;

// Each attempt calls AWS Rekognition; cap retries per user per rolling day.
const MAX_ATTEMPTS_PER_DAY = 5;

type AuditOutcome = "success" | "rejected";

// Best-effort append to public.audit_logs; never blocks the KYC flow.
async function audit(
  client: ReturnType<typeof createClient>,
  req: Request,
  entry: { action: string; outcome: AuditOutcome; actorId: string; statusCode: number; metadata?: Record<string, unknown> },
) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  const line = { audit: true, ...entry, ip: forwarded };
  console.log(JSON.stringify(line));
  const { error } = await client.from("audit_logs").insert({
    action: entry.action,
    outcome: entry.outcome,
    actor_id: entry.actorId,
    target_type: "user",
    target_id: entry.actorId,
    status_code: entry.statusCode,
    ip: forwarded,
    metadata: entry.metadata ?? {},
  });
  if (error) console.error(JSON.stringify({ audit: true, action: entry.action, err: error.message }));
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // 1. Authenticate user via JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Client with user's JWT (for auth)
    const supabaseUser = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Service client for admin operations
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // 2. Get request body
    const { documentPath, selfiePath, biometricConsent } = await req.json();
    if (!documentPath || !selfiePath) {
      return new Response(
        JSON.stringify({ error: "documentPath and selfiePath are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const escapedUserId = user.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const documentMatch = documentPath.match(
      new RegExp(`^${escapedUserId}/([0-9a-f-]{36})/document\\.jpg$`, "i")
    );
    const selfieMatch = selfiePath.match(
      new RegExp(`^${escapedUserId}/([0-9a-f-]{36})/selfie\\.jpg$`, "i")
    );
    if (!documentMatch || !selfieMatch || documentMatch[1] !== selfieMatch[1]) {
      return new Response(
        JSON.stringify({ error: "Invalid KYC document paths" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: currentProfile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("kyc_status")
      .eq("id", user.id)
      .single();
    if (profileError) {
      return new Response(
        JSON.stringify({ error: "Failed to load KYC status" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    if (currentProfile.kyc_status === "APPROVED" || currentProfile.kyc_status === "PENDING") {
      return new Response(
        JSON.stringify({
          error: currentProfile.kyc_status === "APPROVED"
            ? "Identity already verified"
            : "KYC submission already under review",
        }),
        { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count: recentAttempts, error: attemptsError } = await supabaseAdmin
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("actor_id", user.id)
      .eq("action", "kyc.submit")
      .eq("outcome", "success")
      .gte("created_at", since);
    if (attemptsError) {
      console.error("Failed to count KYC attempts:", attemptsError.message);
    } else if ((recentAttempts ?? 0) >= MAX_ATTEMPTS_PER_DAY) {
      // Only logged: storing blocked requests would let a user grow the append-only table.
      console.warn(JSON.stringify({ audit: true, action: "kyc.submit", outcome: "rate_limited", actorId: user.id }));
      return new Response(
        JSON.stringify({ error: "Limite de tentativas de verificação atingido. Tente novamente em 24 horas." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "Retry-After": "86400" } }
      );
    }

    // 3. Download images from Supabase Storage
    const [docResult, selfieResult] = await Promise.all([
      supabaseAdmin.storage.from("kyc-documents").download(documentPath),
      supabaseAdmin.storage.from("kyc-documents").download(selfiePath),
    ]);

    if (docResult.error || selfieResult.error) {
      return new Response(
        JSON.stringify({
          error: "Não recebemos as fotos. Envie de novo.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Recorded before calling Rekognition so every paid attempt counts toward the limit.
    await audit(supabaseAdmin, req, { action: "kyc.submit", outcome: "success", actorId: user.id, statusCode: 202 });
    const auditRejection = (reason: string) => audit(supabaseAdmin, req, {
      action: "kyc.result", outcome: "rejected", actorId: user.id, statusCode: 200, metadata: { kycStatus: "REJECTED", reason },
    });

    const docBytes = new Uint8Array(await docResult.data.arrayBuffer());
    const selfieBytes = new Uint8Array(await selfieResult.data.arrayBuffer());

    // 4. Initialize Rekognition client
    const rekognition = new RekognitionClient({
      region: Deno.env.get("AWS_REGION") || "us-east-1",
      credentials: {
        accessKeyId: Deno.env.get("AWS_ACCESS_KEY_ID")!,
        secretAccessKey: Deno.env.get("AWS_SECRET_ACCESS_KEY")!,
      },
    });

    // 5. DetectFaces on selfie — verify it's a real face with good quality
    const detectCommand = new DetectFacesCommand({
      Image: { Bytes: selfieBytes },
      Attributes: ["ALL"],
    });

    const detectResult = await rekognition.send(detectCommand);
    const faces = detectResult.FaceDetails || [];

    if (faces.length === 0) {
      // No face detected in selfie
      await supabaseAdmin
        .from("profiles")
        .update({
          kyc_status: "REJECTED",
          kyc_rejection_reason: "Nenhum rosto detectado na selfie. Tente novamente com melhor iluminação.",
          kyc_submitted_at: new Date().toISOString(),
          kyc_reviewed_at: new Date().toISOString(),
          kyc_document_url: documentPath,
          kyc_selfie_url: selfiePath,
        })
        .eq("id", user.id);

      await auditRejection("no_face");
      return new Response(
        JSON.stringify({
          status: "REJECTED",
          reason: "Nenhum rosto detectado na selfie",
          canRetry: true,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check if eyes are open (basic liveness)
    const mainFace = faces[0];
    // Only a confident reading counts against the person.
    const eyesClosed = mainFace.EyesOpen?.Value === false && (mainFace.EyesOpen.Confidence ?? 0) >= 90;
    const faceConfidence = mainFace.Confidence ?? 0;
    const selfieProblem = faces.length > 1
      ? { code: "many_faces", reason: "Apareceu mais de uma pessoa na selfie. Tire a foto sozinho(a)." }
      : faceConfidence < 90
      ? { code: "low_quality", reason: "A selfie ficou pouco nítida. Tente de novo com mais luz." }
      : eyesClosed
      ? { code: "eyes_closed", reason: "Seus olhos aparecem fechados. Tire outra selfie com os olhos abertos." }
      : null;

    if (selfieProblem) {
      await supabaseAdmin
        .from("profiles")
        .update({
          kyc_status: "REJECTED",
          kyc_rejection_reason: selfieProblem.reason,
          kyc_submitted_at: new Date().toISOString(),
          kyc_reviewed_at: new Date().toISOString(),
          kyc_document_url: documentPath,
          kyc_selfie_url: selfiePath,
        })
        .eq("id", user.id);

      await auditRejection(selfieProblem.code);
      return new Response(
        JSON.stringify({
          status: "REJECTED",
          reason: selfieProblem.reason,
          canRetry: true,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // 6. CompareFaces — compare document photo with selfie
    const compareCommand = new CompareFacesCommand({
      SourceImage: { Bytes: docBytes },
      TargetImage: { Bytes: selfieBytes },
      SimilarityThreshold: 70, // Low threshold to get results even for low matches
    });

    let similarityScore = 0;
    let compareError = null;

    try {
      const compareResult = await rekognition.send(compareCommand);
      const matches = compareResult.FaceMatches || [];
      if (matches.length > 0) {
        similarityScore = matches[0].Similarity ?? 0;
      }
    } catch (err: any) {
      // If no face found in source (document), handle gracefully
      if (err.name === "InvalidParameterException") {
        compareError = "Não foi possível detectar um rosto no documento. Certifique-se de que a foto do RG/CNH está clara.";
      } else {
        throw err;
      }
    }

    // 7. Determine KYC status based on score
    let kycStatus: string;
    let rejectionReason: string | null = null;

    if (compareError) {
      kycStatus = "REJECTED";
      rejectionReason = compareError;
    } else if (similarityScore >= REVIEW_THRESHOLD) {
      // Face matching is a triage signal, not a complete identity decision.
      // A human reviewer must validate the immutable document submission.
      kycStatus = "PENDING";
    } else {
      kycStatus = "REJECTED";
      // Never say how close it was: the score helps whoever is trying to pass with another face.
      rejectionReason = "Não conseguimos confirmar que o rosto do documento é o mesmo da selfie. Tente com fotos mais nítidas.";
    }

    // 8. Update profile
    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({
        kyc_status: kycStatus,
        kyc_similarity_score: similarityScore,
        kyc_document_url: documentPath,
        kyc_selfie_url: selfiePath,
        kyc_submitted_at: new Date().toISOString(),
        kyc_reviewed_at: kycStatus !== "PENDING" ? new Date().toISOString() : null,
        kyc_rejection_reason: rejectionReason,
        // Older app versions do not ask yet, so their submissions stay without a date.
        kyc_consent_at: biometricConsent === true ? new Date().toISOString() : null,
      })
      .eq("id", user.id);

    if (updateError) {
      console.error("Error updating profile:", updateError);
      return new Response(
        JSON.stringify({ error: "Failed to update profile" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    await audit(supabaseAdmin, req, {
      action: "kyc.result",
      outcome: kycStatus === "PENDING" ? "success" : "rejected",
      actorId: user.id,
      statusCode: 200,
      metadata: { kycStatus, similarityScore: Math.round(similarityScore) },
    });

    return new Response(
      JSON.stringify({
        status: kycStatus,
        reason: rejectionReason,
        canRetry: kycStatus === "REJECTED",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("KYC verification error:", error);
    return new Response(
      JSON.stringify({ error: "Não foi possível concluir a verificação. Tente de novo em alguns minutos." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
