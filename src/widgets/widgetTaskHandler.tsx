// src/widgets/widgetTaskHandler.tsx
import React from 'react';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { ShiftPanicWidget } from './ShiftPanicWidget';

export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  switch (props.widgetAction) {
    case 'WIDGET_ADDED':
    case 'WIDGET_UPDATE':
    case 'WIDGET_RESIZED':
    case 'WIDGET_CLICK':
      await props.renderWidget(<ShiftPanicWidget />);
      break;
    default:
      break;
  }
}
