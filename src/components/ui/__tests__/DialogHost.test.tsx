import React from 'react';
import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { getDialog, showDialog } from '@/shared/lib/dialog';
import { DialogHost } from '../DialogHost';

jest.mock('@/components/ui/icon', () => ({ AppIcon: () => null }));
jest.mock('@/shared/hooks/useReducedMotion', () => ({ useReducedMotion: () => true }));
jest.mock('react-native-screens', () => ({ FullWindowOverlay: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

describe('confirmation dialog', () => {
    let tree: renderer.ReactTestRenderer;
    const texts = () => tree.root.findAllByType(Text).map((node) => node.props.children);
    const press = (match: Record<string, string>) => {
        const target = tree.root.findAll((node) => typeof node.props.onPress === 'function'
            && Object.entries(match).every(([key, value]) => node.props[key] === value))[0];
        const onPress = target.props.onPress as () => void;
        act(onPress);
        return onPress;
    };

    beforeEach(() => { act(() => { tree = renderer.create(<DialogHost />); }); });
    afterEach(() => { act(() => { tree.unmount(); }); });

    it('shows the question with the action first and runs it once', () => {
        const remove = jest.fn();
        act(() => showDialog('Remover prato?', 'Homus sai do cardápio.', [
            { text: 'Voltar', style: 'cancel' },
            { text: 'Remover', style: 'destructive', onPress: remove },
        ]));
        expect(texts()).toEqual(['Remover prato?', 'Homus sai do cardápio.', 'Remover', 'Voltar']);

        const onPress = press({ label: 'Remover' });
        act(onPress); // A quick second tap.
        expect(remove).toHaveBeenCalledTimes(1);
        expect(getDialog()).toBeNull();
    });

    it('does nothing when the person touches outside', () => {
        const remove = jest.fn();
        act(() => showDialog('Remover prato?', '', [{ text: 'Remover', style: 'destructive', onPress: remove }, { text: 'Voltar', style: 'cancel' }]));
        press({ testID: 'dialog-backdrop' });
        expect(remove).not.toHaveBeenCalled();
        expect(getDialog()).toBeNull();
    });

    it('lets an answer open the next question', () => {
        act(() => showDialog('Sair da criação?', '', [{ text: 'Excluir rascunho', onPress: () => showDialog('Excluir rascunho?', '', []) }]));
        press({ label: 'Excluir rascunho' });
        expect(getDialog()?.title).toBe('Excluir rascunho?');
    });
});
