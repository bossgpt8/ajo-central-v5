import type { ReactNode } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type AppIconName =
  | 'phone-portrait-outline'
  | 'people'
  | 'wallet'
  | 'people-outline'
  | 'shield-checkmark-outline'
  | 'shield-checkmark'
  | 'stats-chart-outline'
  | 'flash-outline'
  | 'arrow-forward'
  | 'chevron-forward'
  | 'lock-closed-outline'
  | 'checkmark-circle'
  | 'checkmark-circle-outline'
  | 'information-circle-outline'
  | 'refresh'
  | 'wifi'
  | 'cloud-offline-outline'
  | 'cloud-done-outline'
  | 'chevron-up'
  | 'chevron-down'
  | 'alert-circle'
  | 'alert-triangle'
  | 'x';

type AppIconProps = {
  name: AppIconName;
  size: number;
  color: string;
};

const line = {
  fill: 'none' as const,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function IconShape({
  name,
  color,
}: {
  name: AppIconName;
  color: string;
}): ReactNode {
  switch (name) {
    case 'phone-portrait-outline':
      return (
        <>
          <Rect x="6" y="2" width="12" height="20" rx="2.5" {...line} />
          <Path d="M10 18h4" {...line} />
        </>
      );
    case 'people':
    case 'people-outline':
      return (
        <>
          <Circle cx="9" cy="8" r="3" {...line} />
          <Circle cx="17" cy="9" r="2.3" {...line} />
          <Path d="M3.5 20v-1.6a5.5 5.5 0 0 1 11 0V20z" {...line} />
          <Path d="M15.5 14.5a4.2 4.2 0 0 1 5 4.1V20h-4" {...line} />
        </>
      );
    case 'wallet':
      return (
        <>
          <Path d="M4 6.5h14a2 2 0 0 1 2 2V19H4a2 2 0 0 1-2-2V7.5a3 3 0 0 1 3-3h12" {...line} />
          <Path d="M16 11h5v4h-5a2 2 0 0 1 0-4z" {...line} />
          <Circle cx="16.5" cy="13" r=".55" fill={color} />
        </>
      );
    case 'shield-checkmark':
    case 'shield-checkmark-outline':
      return (
        <>
          <Path d="M12 2.5 20 6v5.2c0 5.1-3.4 8.5-8 10.3-4.6-1.8-8-5.2-8-10.3V6z" {...line} />
          <Path d="m8.5 12 2.2 2.2 4.9-5" {...line} />
        </>
      );
    case 'stats-chart-outline':
      return (
        <>
          <Path d="M4 20V12h4v8M10 20V8h4v12M16 20V4h4v16" {...line} />
          <Path d="m4 8 5-4 4 2 6-4" {...line} />
          <Path d="M16 2h3v3" {...line} />
        </>
      );
    case 'flash-outline':
      return <Path d="m13 2-9 12h7l-1 8 10-13h-7z" {...line} />;
    case 'arrow-forward':
      return (
        <>
          <Path d="M4 12h15" {...line} />
          <Path d="m13 5 7 7-7 7" {...line} />
        </>
      );
    case 'chevron-forward':
      return <Path d="m9 5 7 7-7 7" {...line} />;
    case 'lock-closed-outline':
      return (
        <>
          <Rect x="4" y="10" width="16" height="12" rx="2" {...line} />
          <Path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v4" {...line} />
        </>
      );
    case 'checkmark-circle':
    case 'checkmark-circle-outline':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...line} />
          <Path d="m7.5 12.5 3 3 6-7" {...line} />
        </>
      );
    case 'information-circle-outline':
    case 'alert-circle':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...line} />
          <Path d="M12 11v5" {...line} />
          <Circle cx="12" cy="8" r=".65" fill={color} />
        </>
      );
    case 'refresh':
      return (
        <>
          <Path d="M20 7v5h-5M4 17v-5h5" {...line} />
          <Path d="M5.5 9a7 7 0 0 1 12-2L20 12M4 12l2.5 5a7 7 0 0 0 12-2" {...line} />
        </>
      );
    case 'wifi':
      return (
        <>
          <Path d="M3 9a14 14 0 0 1 18 0M6.5 12.5a9 9 0 0 1 11 0M10 16a4 4 0 0 1 4 0" {...line} />
          <Circle cx="12" cy="19" r="1" fill={color} />
        </>
      );
    case 'cloud-offline-outline':
      return (
        <>
          <Path d="M7.5 18H6a4 4 0 0 1-.4-8 6.5 6.5 0 0 1 12.1-1.4" {...line} />
          <Path d="M20 13.5a4.5 4.5 0 0 1-3.5 4.4M4 4l16 16" {...line} />
        </>
      );
    case 'cloud-done-outline':
      return (
        <>
          <Path d="M7.5 18H6a4 4 0 0 1-.4-8 6.5 6.5 0 0 1 12.2-1.4 4.4 4.4 0 0 1 2.1 7.7" {...line} />
          <Path d="m14 17 2 2 4-4" {...line} />
        </>
      );
    case 'chevron-up':
      return <Path d="m6 15 6-6 6 6" {...line} />;
    case 'chevron-down':
      return <Path d="m6 9 6 6 6-6" {...line} />;
    case 'alert-triangle':
      return (
        <>
          <Path d="M10.3 4.2 2.8 18a2 2 0 0 0 1.8 3h14.8a2 2 0 0 0 1.8-3L13.7 4.2a2 2 0 0 0-3.4 0z" {...line} />
          <Path d="M12 9v4" {...line} />
          <Circle cx="12" cy="16.5" r=".65" fill={color} />
        </>
      );
    case 'x':
      return <Path d="m6 6 12 12M18 6 6 18" {...line} />;
  }
}

export function AppIcon({ name, size, color }: AppIconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      accessible={false}
    >
      {IconShape({ name, color })}
    </Svg>
  );
}
