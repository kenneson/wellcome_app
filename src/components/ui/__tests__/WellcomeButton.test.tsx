import React from 'react';
import { StyleSheet } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { WellcomeButton } from '../wellcome/WellcomeButton';
import { WellcomeIconButton } from '../wellcome/WellcomeIconButton';

jest.mock('@/components/ui/icon', () => ({ AppIcon: () => null }));

// The app loads this on the phone, where NativeWind takes over `style` of every Pressable.
// Outside tests it is loaded by the JSX runtime.
require('react-native-css-interop/dist/runtime/components');

function buttonStyle(element: React.ReactElement) {
    let tree!: renderer.ReactTestRenderer;
    act(() => { tree = renderer.create(element); });
    const host = tree.root.find((node) => typeof node.type === 'string' && node.props.accessibilityRole === 'button');
    return StyleSheet.flatten(host.props.style);
}

describe('buttons on the phone', () => {
    it('draws the main button with its background and height', () => {
        expect(buttonStyle(<WellcomeButton label="Continuar" onPress={() => undefined} />))
            .toMatchObject({ backgroundColor: '#BD4812', minHeight: 48, width: '100%' });
    });

    it('draws the icon button with its touch area', () => {
        expect(buttonStyle(<WellcomeIconButton icon="close" accessibilityLabel="Fechar" />))
            .toMatchObject({ width: 48, height: 48 });
    });
});
