import React, { useRef } from 'react';
import {
  ActivityIndicator, Animated, KeyboardTypeOptions, Modal, Pressable, ScrollView, StyleSheet, Text,
  TextInput, TextStyle, View, ViewStyle, FlatList,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { haptic } from '../lib/haptics';
import { DemoBanner } from './DemoBanner';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Screen({ children, scroll = true, edges = ['top'], padded = true }: {
  children: React.ReactNode; scroll?: boolean; edges?: Edge[]; padded?: boolean;
}) {
  const { theme } = useTheme();
  const inner = padded ? { padding: 20, paddingBottom: 40, gap: 16 } : undefined;
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: theme.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={inner} keyboardShouldPersistTaps="handled"><DemoBanner />{children}</ScrollView>
      ) : (
        <View style={[{ flex: 1 }, inner]}><DemoBanner />{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Title({ children, sub }: { children: React.ReactNode; sub?: string }) {
  const { theme } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: theme.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 }}>{children}</Text>
      {sub ? <Text style={{ color: theme.textDim, fontSize: 16 }}>{sub}</Text> : null}
    </View>
  );
}

export function Label({ children, style }: { children: React.ReactNode; style?: TextStyle }) {
  const { theme } = useTheme();
  return <Text style={[{ color: theme.textDim, fontSize: 13, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase' }, style]}>{children}</Text>;
}

export function Body({ children, dim, style, numberOfLines }: { children: React.ReactNode; dim?: boolean; style?: TextStyle; numberOfLines?: number }) {
  const { theme } = useTheme();
  return <Text numberOfLines={numberOfLines} style={[{ color: dim ? theme.textDim : theme.text, fontSize: 16, lineHeight: 22 }, style]}>{children}</Text>;
}

/** Press-scale animation + haptic, used by every tappable surface. */
function usePressAnim() {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(scale, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 6 }).start();
  return { scale, onPressIn: () => to(0.96), onPressOut: () => to(1) };
}

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, style, size = 'lg' }: {
  title: string; onPress: () => void; icon?: IconName; variant?: Variant; loading?: boolean; disabled?: boolean;
  style?: ViewStyle; size?: 'lg' | 'md';
}) {
  const { theme } = useTheme();
  const anim = usePressAnim();
  const bg = variant === 'primary' ? theme.accent : variant === 'danger' ? theme.danger : variant === 'secondary' ? theme.surfaceAlt : 'transparent';
  const fg = variant === 'primary' ? theme.onAccent : variant === 'danger' ? '#fff' : theme.text;
  const off = disabled || loading;
  return (
    <Animated.View style={[{ transform: [{ scale: anim.scale }], opacity: off ? 0.55 : 1 }, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        disabled={off}
        onPressIn={anim.onPressIn}
        onPressOut={anim.onPressOut}
        onPress={() => { haptic.tap(); onPress(); }}
        style={{
          minHeight: size === 'lg' ? theme.touch : 50, borderRadius: theme.radius, backgroundColor: bg,
          borderWidth: variant === 'ghost' ? 1.5 : 0, borderColor: theme.border,
          flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18,
        }}
      >
        {loading ? <ActivityIndicator color={fg} /> : icon ? <MaterialCommunityIcons name={icon} size={24} color={fg} /> : null}
        <Text style={{ color: fg, fontSize: size === 'lg' ? 19 : 16, fontWeight: '800' }}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function IconButton({ icon, onPress, label, color }: { icon: IconName; onPress: () => void; label: string; color?: string }) {
  const { theme } = useTheme();
  return (
    <Pressable accessibilityLabel={label} hitSlop={10} onPress={() => { haptic.select(); onPress(); }}
      style={({ pressed }) => ({ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.surfaceAlt : 'transparent' })}>
      <MaterialCommunityIcons name={icon} size={28} color={color ?? theme.text} />
    </Pressable>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  const { theme } = useTheme();
  const anim = usePressAnim();
  const base: ViewStyle = { backgroundColor: theme.surface, borderRadius: theme.radius, padding: 16, borderWidth: 1, borderColor: theme.border, gap: 10 };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Animated.View style={{ transform: [{ scale: anim.scale }] }}>
      <Pressable onPressIn={anim.onPressIn} onPressOut={anim.onPressOut} onPress={() => { haptic.select(); onPress(); }} style={[base, style]}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

export function Field({ label, value, onChangeText, placeholder, keyboardType, error, warning, autoCapitalize, multiline, prefix, onBlur, autoFocus, secure }: {
  label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; keyboardType?: KeyboardTypeOptions;
  error?: string | null; warning?: string | null; autoCapitalize?: 'none' | 'words' | 'characters' | 'sentences';
  multiline?: boolean; prefix?: string; onBlur?: () => void; autoFocus?: boolean; secure?: boolean;
}) {
  const { theme } = useTheme();
  const borderColor = error ? theme.danger : warning ? theme.warning : theme.border;
  return (
    <View style={{ gap: 6 }}>
      {label ? <Label>{label}</Label> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: 12, borderWidth: 1.5, borderColor, minHeight: 58, paddingHorizontal: 14 }}>
        {prefix ? <Text style={{ color: theme.textDim, fontSize: 18, marginRight: 4 }}>{prefix}</Text> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onBlur={onBlur}
          placeholder={placeholder}
          placeholderTextColor={theme.textDim}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          multiline={multiline}
          autoFocus={autoFocus}
          secureTextEntry={secure}
          selectionColor={theme.accent}
          style={{ flex: 1, color: theme.text, fontSize: 18, paddingVertical: 12 }}
        />
      </View>
      {error ? <Text style={{ color: theme.danger, fontSize: 14 }}>{error}</Text> : warning ? <Text style={{ color: theme.warning, fontSize: 14 }}>{warning}</Text> : null}
    </View>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress: () => void; icon?: IconName }) {
  const { theme } = useTheme();
  return (
    <Pressable onPress={() => { haptic.select(); onPress(); }}
      style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: active ? theme.accent : theme.surface, borderWidth: 1, borderColor: active ? theme.accent : theme.border }}>
      {icon ? <MaterialCommunityIcons name={icon} size={18} color={active ? theme.onAccent : theme.text} /> : null}
      <Text style={{ color: active ? theme.onAccent : theme.text, fontWeight: '700', fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string; icon?: IconName }[]; value: T; onChange: (v: T) => void }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: theme.surfaceAlt, borderRadius: 14, padding: 4, gap: 4 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => { haptic.select(); onChange(o.value); }}
            style={{ flex: 1, minHeight: 52, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, backgroundColor: on ? theme.accent : 'transparent' }}>
            {o.icon ? <MaterialCommunityIcons name={o.icon} size={20} color={on ? theme.onAccent : theme.text} /> : null}
            <Text style={{ color: on ? theme.onAccent : theme.text, fontWeight: '800', fontSize: 16 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export type StatusKind = 'delivered' | 'sending' | 'pending' | 'failed' | 'duplicate' | 'review';

export function StatusBadge({ kind }: { kind: StatusKind }) {
  const { theme } = useTheme();
  const map: Record<StatusKind, { label: string; color: string; icon: IconName }> = {
    delivered: { label: 'Delivered', color: theme.success, icon: 'check-circle' },
    sending: { label: 'Sending', color: theme.info, icon: 'progress-upload' },
    pending: { label: 'Pending', color: theme.warning, icon: 'clock-outline' },
    failed: { label: 'Failed', color: theme.danger, icon: 'alert-circle' },
    duplicate: { label: 'Duplicate?', color: theme.warning, icon: 'content-copy' },
    review: { label: 'Needs review', color: theme.accent, icon: 'pencil-circle' },
  };
  const m = map[kind];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, backgroundColor: m.color + '22', alignSelf: 'flex-start' }}>
      <MaterialCommunityIcons name={m.icon} size={15} color={m.color} />
      <Text style={{ color: m.color, fontWeight: '800', fontSize: 13 }}>{m.label}</Text>
    </View>
  );
}

export function Banner({ tone, icon, children, action }: { tone: 'info' | 'warning' | 'danger' | 'success'; icon?: IconName; children: React.ReactNode; action?: { label: string; onPress: () => void } }) {
  const { theme } = useTheme();
  const color = tone === 'info' ? theme.info : tone === 'warning' ? theme.warning : tone === 'danger' ? theme.danger : theme.success;
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: 12, backgroundColor: color + '1F', borderLeftWidth: 4, borderLeftColor: color }}>
      {icon ? <MaterialCommunityIcons name={icon} size={22} color={color} /> : null}
      <View style={{ flex: 1 }}>{typeof children === 'string' ? <Body>{children}</Body> : children}</View>
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={8} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: color }}>
          <Text style={{ color: '#111', fontWeight: '800' }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;
}

export function KV({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  const { theme } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 }}>
      <Text style={{ color: theme.textDim, fontSize: 15 }}>{k}</Text>
      <Text style={{ color: theme.text, fontSize: strong ? 18 : 15, fontWeight: strong ? '800' : '600', flexShrink: 1, textAlign: 'right' }}>{v}</Text>
    </View>
  );
}

export function EmptyState({ icon, title, text }: { icon: IconName; title: string; text?: string }) {
  const { theme } = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: 40, gap: 10 }}>
      <MaterialCommunityIcons name={icon} size={56} color={theme.textDim} />
      <Text style={{ color: theme.text, fontSize: 18, fontWeight: '700' }}>{title}</Text>
      {text ? <Text style={{ color: theme.textDim, textAlign: 'center' }}>{text}</Text> : null}
    </View>
  );
}

/** Bottom-sheet style picker for choosing from a list (jobs, vehicles, employees). */
export function PickerModal<T>({ visible, title, items, keyOf, labelOf, subOf, onPick, onClose, allowClear }: {
  visible: boolean; title: string; items: T[]; keyOf: (t: T) => string; labelOf: (t: T) => string; subOf?: (t: T) => string;
  onPick: (t: T | null) => void; onClose: () => void; allowClear?: boolean;
}) {
  const { theme } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: '#0008' }} onPress={onClose} />
      <View style={{ maxHeight: '70%', backgroundColor: theme.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingBottom: 30 }}>
        <Row style={{ justifyContent: 'space-between', padding: 16 }}>
          <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800' }}>{title}</Text>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </Row>
        <FlatList
          data={items}
          keyExtractor={keyOf}
          ListHeaderComponent={allowClear ? (
            <Pressable onPress={() => onPick(null)} style={styles.pickRow}><Text style={{ color: theme.textDim, fontSize: 17 }}>Any / clear</Text></Pressable>
          ) : undefined}
          renderItem={({ item }) => (
            <Pressable onPress={() => { haptic.select(); onPick(item); }} style={({ pressed }) => [styles.pickRow, { backgroundColor: pressed ? theme.surfaceAlt : 'transparent', borderBottomColor: theme.border }]}>
              <Text style={{ color: theme.text, fontSize: 18, fontWeight: '700' }}>{labelOf(item)}</Text>
              {subOf ? <Text style={{ color: theme.textDim, marginTop: 2 }}>{subOf(item)}</Text> : null}
            </Pressable>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  pickRow: { paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 60, justifyContent: 'center' },
});
