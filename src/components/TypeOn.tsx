import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useTheme } from '../lib/theme';

type Mode = 'clips' | 'typewriter';

/**
 * Animated text that types itself on.
 *
 * - `clips` (default): short-video caption style. Words pop in one at a time with a
 *   springy scale + rise, and the newest word flashes in the accent color.
 * - `typewriter`: characters appear one by one behind a blinking cursor.
 *
 * Screen readers get the full text immediately, and the animation is skipped when the
 * OS "Reduce motion" setting is on.
 */
export function TypeOn({
  text, mode = 'clips', speed, delay = 0, highlight = true, loop = false, loopPause = 1800,
  style, containerStyle, onDone,
}: {
  text: string;
  mode?: Mode;
  /** ms per word (clips) or per character (typewriter). */
  speed?: number;
  /** ms before the first word/character appears. */
  delay?: number;
  /** clips only: flash the newest word in the accent color. */
  highlight?: boolean;
  /** Replay forever, pausing `loopPause` ms on the finished text. */
  loop?: boolean;
  loopPause?: number;
  style?: TextStyle;
  containerStyle?: ViewStyle;
  onDone?: () => void;
}) {
  const reduceMotion = useReduceMotion();
  if (reduceMotion) {
    return (
      <View style={containerStyle}>
        <Text style={style}>{text}</Text>
      </View>
    );
  }
  return mode === 'typewriter' ? (
    <Typewriter text={text} speed={speed ?? 45} delay={delay} loop={loop} loopPause={loopPause} style={style} containerStyle={containerStyle} onDone={onDone} />
  ) : (
    <Clips text={text} speed={speed ?? 220} delay={delay} highlight={highlight} loop={loop} loopPause={loopPause} style={style} containerStyle={containerStyle} onDone={onDone} />
  );
}

function useReduceMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setOn(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => { alive = false; sub.remove(); };
  }, []);
  return on;
}

/* ---------------------------------- clips ---------------------------------- */

function Clips({ text, speed, delay, highlight, loop, loopPause, style, containerStyle, onDone }: {
  text: string; speed: number; delay: number; highlight: boolean; loop: boolean; loopPause: number;
  style?: TextStyle; containerStyle?: ViewStyle; onDone?: () => void;
}) {
  const { theme } = useTheme();
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const anims = useMemo(() => words.map(() => new Animated.Value(0)), [words]);
  const [active, setActive] = useState(-1);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let cancelled = false;

    const run = () => {
      anims.forEach((a) => a.setValue(0));
      setActive(-1);
      words.forEach((_, i) => {
        timers.push(setTimeout(() => {
          if (cancelled) return;
          setActive(i);
          Animated.spring(anims[i], { toValue: 1, useNativeDriver: true, speed: 22, bounciness: 14 }).start();
        }, delay + i * speed));
      });
      const end = delay + words.length * speed;
      timers.push(setTimeout(() => {
        if (cancelled) return;
        setActive(-1);
        doneRef.current?.();
        if (loop) {
          timers.push(setTimeout(() => {
            if (cancelled) return;
            Animated.parallel(anims.map((a) => Animated.timing(a, { toValue: 0, duration: 180, useNativeDriver: true }))).start(() => {
              if (!cancelled) run();
            });
          }, loopPause));
        }
      }, end + 150));
    };

    run();
    return () => { cancelled = true; timers.forEach(clearTimeout); anims.forEach((a) => a.stopAnimation()); };
  }, [anims, words, speed, delay, loop, loopPause]);

  const baseColor = style?.color ?? theme.text;

  return (
    <View accessible accessibilityLabel={text} style={[{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }, containerStyle]}>
      {words.map((w, i) => {
        const a = anims[i];
        const isActive = highlight && i === active;
        return (
          <Animated.Text
            key={`${i}-${w}`}
            importantForAccessibility="no"
            style={[
              style,
              {
                color: isActive ? theme.accent : baseColor,
                marginRight: i === words.length - 1 ? 0 : 6,
                opacity: a.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
                transform: [
                  { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
                  { scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                ],
              },
            ]}
          >
            {w}
          </Animated.Text>
        );
      })}
    </View>
  );
}

/* -------------------------------- typewriter -------------------------------- */

function Typewriter({ text, speed, delay, loop, loopPause, style, containerStyle, onDone }: {
  text: string; speed: number; delay: number; loop: boolean; loopPause: number;
  style?: TextStyle; containerStyle?: ViewStyle; onDone?: () => void;
}) {
  const { theme } = useTheme();
  const [count, setCount] = useState(0);
  const blink = useRef(new Animated.Value(1)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const anim = Animated.loop(Animated.sequence([
      Animated.timing(blink, { toValue: 0, duration: 400, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(blink, { toValue: 1, duration: 400, useNativeDriver: true }),
    ]));
    anim.start();
    return () => anim.stop();
  }, [blink]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const step = (n: number) => {
      if (cancelled) return;
      setCount(n);
      if (n < text.length) {
        // Linger a little on punctuation so it reads like someone typing.
        const pause = /[.,!?]/.test(text[n - 1] ?? '') ? speed * 6 : speed;
        timer = setTimeout(() => step(n + 1), pause);
      } else {
        doneRef.current?.();
        if (loop) timer = setTimeout(() => step(0), loopPause);
      }
    };
    timer = setTimeout(() => step(0), delay);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [text, speed, delay, loop, loopPause]);

  const fontSize = style?.fontSize ?? 16;

  return (
    <View accessible accessibilityLabel={text} style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }, containerStyle]}>
      <Text importantForAccessibility="no" style={style}>{text.slice(0, count)}</Text>
      <Animated.View
        style={{ width: 2, height: fontSize * 1.1, marginLeft: 2, backgroundColor: theme.accent, opacity: blink }}
      />
    </View>
  );
}
