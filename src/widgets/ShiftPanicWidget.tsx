// src/widgets/ShiftPanicWidget.tsx
// Android Home-Screen Panic Widget ("I'm Frozen — Rescue Me") for standalone APK builds.

import React from 'react';
import { FlexWidget, ImageWidget, TextWidget } from 'react-native-android-widget';

export function ShiftPanicWidget() {
  return (
    <FlexWidget
      style={{
        height: 'match_parent',
        width: 'match_parent',
        flexDirection: 'row',
        justifyContent: 'flex-start',
        alignItems: 'center',
        backgroundColor: '#0B0E17',
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderWidth: 1,
        borderColor: '#2DD4BF',
      }}
      clickAction="OPEN_URI"
      clickActionData={{ uri: 'shift://home?autoFocus=1' }}
    >
      <ImageWidget
        image={require('../../assets/icon.png')}
        imageWidth={44}
        imageHeight={44}
        radius={12}
        style={{ marginRight: 12 }}
      />
      <FlexWidget
        style={{
          flex: 1,
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        <TextWidget
          text="SHIFT • 120s RESET"
          style={{
            fontSize: 10,
            color: '#2DD4BF',
            fontWeight: 'bold',
            letterSpacing: 1,
          }}
        />
        <TextWidget
          text="I'm Frozen"
          style={{
            fontSize: 17,
            color: '#F9FAFB',
            fontWeight: 'bold',
            marginTop: 2,
          }}
        />
        <TextWidget
          text="Tap to dump what's stuck ➔"
          style={{
            fontSize: 11,
            color: '#94A3B8',
            marginTop: 2,
          }}
        />
      </FlexWidget>
    </FlexWidget>
  );
}
