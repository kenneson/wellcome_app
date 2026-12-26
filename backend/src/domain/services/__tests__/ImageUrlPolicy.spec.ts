import { isTrustedImageUrl } from '../ImageUrlPolicy';

describe('isTrustedImageUrl', () => {
    const storage = 'https://project.supabase.co';
    it.each([
        ['https://project.supabase.co/storage/v1/object/public/avatars/a.jpg', true],
        ['https://lh3.googleusercontent.com/a/photo', true],
        ['https://project.supabase.co.evil.com/a.jpg', false],
        ['https://evilgoogleusercontent.com/a.jpg', false],
        ['javascript:alert(1)', false],
        ['not a url', false],
    ])('%s is %s', (url, expected) => expect(isTrustedImageUrl(url, storage)).toBe(expected));
});
