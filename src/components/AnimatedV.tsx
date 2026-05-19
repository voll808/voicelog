import React, { useEffect } from 'react';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/constants/ThemeContext';

// Path length for "M 8 10 L 28 50 L 48 10":
// segment 1: sqrt((28-8)^2 + (50-10)^2) = sqrt(400+1600) = sqrt(2000) ≈ 44.72
// segment 2: sqrt((48-28)^2 + (10-50)^2) = sqrt(400+1600) = sqrt(2000) ≈ 44.72
// Total ≈ 89.44, rounded up to 92 for safety
const PATH_LENGTH = 92;

const AnimatedPath = Animated.createAnimatedComponent(Path);

type Props = {
  size?: number;
  color?: string;
  drawDuration?: number;
  holdDuration?: number;
  onComplete?: () => void;
};

function scheduleComplete(callback: () => void, delay: number) {
  setTimeout(callback, delay);
}

export function AnimatedV({
  size = 120,
  color,
  drawDuration = 400,
  holdDuration = 600,
  onComplete,
}: Props) {
  const { colors } = useTheme();
  const strokeColor = color ?? colors.signal;
  const dashOffset = useSharedValue(PATH_LENGTH);

  useEffect(() => {
    dashOffset.value = withTiming(0, {
      duration: drawDuration,
      easing: Easing.out(Easing.cubic),
    }, (finished) => {
      if (finished && onComplete) {
        runOnJS(scheduleComplete)(onComplete, holdDuration);
      }
    });
  }, []);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: dashOffset.value,
  }));

  return (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      <AnimatedPath
        d="M 8 10 L 28 50 L 48 10"
        fill="none"
        stroke={strokeColor}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={PATH_LENGTH}
        animatedProps={animatedProps}
      />
    </Svg>
  );
}
