// Snack-compatible navigation for the demo.
//
// The demo used to run on Expo Router, but in Expo Snack (production runtime) Expo Router's
// deep-link setup crashes with "Cannot make a deep link into a standalone app with no custom
// scheme defined". This module keeps the same small API the screens use (Stack, Tabs,
// useRouter, useLocalSearchParams, useSegments, useFocusEffect, usePreventRemove) on top of
// plain React Navigation, which needs no URL scheme. Screens and layouts are unchanged apart
// from their import line; routes are registered in App.tsx.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { Pressable, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  StackActions,
  createNavigationContainerRef,
  useNavigation,
  useRoute,
  type NavigationState,
  type PartialState,
} from '@react-navigation/native';
import { createNativeStackNavigator, type NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { createBottomTabNavigator, type BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';

export { useFocusEffect } from '@react-navigation/native';

// ---------------------------------------------------------------------------
// Route registry (filled by App.tsx, mirrors the former app/ folder)

type ScreenComponent = React.ComponentType<any>;
const stackRoutes: Record<string, ScreenComponent> = {};
const tabRoutes: Record<string, ScreenComponent> = {};
export const TABS_ROUTE = '(tabs)';

export function registerRoutes(stack: Record<string, ScreenComponent>, tabs: Record<string, ScreenComponent>) {
  Object.assign(stackRoutes, stack);
  Object.assign(tabRoutes, tabs);
}

// ---------------------------------------------------------------------------
// Navigation ref + current segments store

export const navigationRef = createNavigationContainerRef<any>();

let segments: string[] = [];
const listeners = new Set<() => void>();

function computeSegments(state: NavigationState | PartialState<NavigationState> | undefined): string[] {
  const out: string[] = [];
  let s: any = state;
  while (s && s.routes && s.routes.length) {
    const r = s.routes[s.index ?? s.routes.length - 1];
    out.push(...String(r.name).split('/'));
    s = r.state;
  }
  return out;
}

function refreshSegments() {
  const next = navigationRef.isReady() ? computeSegments(navigationRef.getRootState()) : [];
  if (next.join('/') !== segments.join('/')) {
    segments = next;
    listeners.forEach((l) => l());
  }
}

export function useSegments(): string[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => segments,
  );
}

// ---------------------------------------------------------------------------
// Router

type Params = Record<string, string | undefined>;
type Href = string | { pathname: string; params?: Params };

function resolve(href: Href): { name: string; params?: Params; tab?: string } {
  const pathname = typeof href === 'string' ? href : href.pathname;
  const params = typeof href === 'string' ? undefined : href.params;
  const clean = pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  const tab = clean === '' ? 'index' : clean;
  if (tabRoutes[tab]) return { name: TABS_ROUTE, tab, params };
  return { name: clean, params };
}

function rootHasTabs() {
  return Boolean(navigationRef.getRootState()?.routes.some((r) => r.name === TABS_ROUTE));
}

export const router = {
  push(href: Href) {
    if (!navigationRef.isReady()) return;
    const t = resolve(href);
    if (t.tab) navigationRef.navigate(TABS_ROUTE, { screen: t.tab, params: t.params });
    else navigationRef.dispatch(StackActions.push(t.name, t.params));
  },
  navigate(href: Href) {
    router.push(href);
  },
  replace(href: Href) {
    if (!navigationRef.isReady()) return;
    const t = resolve(href);
    if (t.tab) {
      const tabParams = { screen: t.tab, params: t.params };
      if (rootHasTabs()) navigationRef.dispatch(StackActions.popTo(TABS_ROUTE, tabParams));
      else navigationRef.dispatch(StackActions.replace(TABS_ROUTE, tabParams));
    } else {
      navigationRef.dispatch(StackActions.replace(t.name, t.params));
    }
  },
  back() {
    if (navigationRef.isReady() && navigationRef.canGoBack()) navigationRef.goBack();
  },
  canGoBack() {
    return navigationRef.isReady() && navigationRef.canGoBack();
  },
};

export function useRouter() {
  return router;
}

export function useLocalSearchParams<T extends Record<string, string | undefined> = Params>(): Partial<T> {
  const route = useRoute();
  return (route.params ?? {}) as Partial<T>;
}

// Blocks leaving the current screen (back button, swipe, router.back/replace) while `prevent`
// is true and calls `onBlocked` instead. Returns a function that turns the guard off at once,
// so a following router call goes through in the same tick.
export function usePreventRemove(prevent: boolean, onBlocked: (e: { data: { action: any } }) => void) {
  const navigation = useNavigation<any>();
  const disabled = useRef(false);
  const preventRef = useRef(prevent);
  preventRef.current = prevent;
  const cbRef = useRef(onBlocked);
  cbRef.current = onBlocked;

  useEffect(
    () =>
      navigation.addListener('beforeRemove', (e: any) => {
        if (!preventRef.current || disabled.current) return;
        e.preventDefault();
        cbRef.current({ data: e.data });
      }),
    [navigation],
  );

  // While guarded, swap the native back button/gesture (which can't be cancelled from JS)
  // for a header button that goes through the guard. Same "Cancel" label as before.
  const guarded = prevent;
  useLayoutEffect(() => {
    if (!guarded) {
      navigation.setOptions({ gestureEnabled: true, headerLeft: undefined });
      return;
    }
    navigation.setOptions({
      gestureEnabled: false,
      headerLeft: ({ tintColor }: { tintColor?: string }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel"
          hitSlop={12}
          onPress={() => navigation.goBack()}
          style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -8 }}
        >
          <MaterialCommunityIcons name="chevron-left" size={32} color={tintColor} />
          <Text style={{ color: tintColor, fontSize: 17 }}>Cancel</Text>
        </Pressable>
      ),
    });
  }, [guarded, navigation]);

  return useCallback(() => {
    disabled.current = true;
  }, []);
}

// ---------------------------------------------------------------------------
// Stack (root navigator, owns the NavigationContainer) and Tabs

const RootStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

type ScreenProps<O> = { name: string; options?: O };

function StackScreen(_: ScreenProps<NativeStackNavigationOptions>) {
  return null;
}
function TabsScreen(_: ScreenProps<BottomTabNavigationOptions & { href?: null }>) {
  return null;
}

function screensOf<O>(children: React.ReactNode): ScreenProps<O>[] {
  const out: ScreenProps<O>[] = [];
  React.Children.forEach(children, (child) => {
    if (React.isValidElement(child)) out.push(child.props as ScreenProps<O>);
  });
  return out;
}

export function Stack({
  screenOptions,
  dark,
  children,
}: {
  screenOptions?: NativeStackNavigationOptions;
  dark?: boolean;
  children?: React.ReactNode;
}) {
  const bg = (screenOptions?.contentStyle as { backgroundColor?: string } | undefined)?.backgroundColor;
  const text = screenOptions?.headerTintColor;
  const navTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        ...(bg ? { background: bg, card: bg } : {}),
        ...(text ? { text } : {}),
      },
    };
  }, [bg, text, dark]);

  const screens = screensOf<NativeStackNavigationOptions>(children);
  return (
    <NavigationContainer ref={navigationRef} theme={navTheme} onReady={refreshSegments} onStateChange={refreshSegments}>
      <RootStack.Navigator initialRouteName={TABS_ROUTE} screenOptions={screenOptions}>
        {screens.map((s) => {
          const component = stackRoutes[s.name];
          if (!component) return null;
          return <RootStack.Screen key={s.name} name={s.name} component={component} options={s.options} />;
        })}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
Stack.Screen = StackScreen;

export function Tabs({
  screenOptions,
  screenListeners,
  children,
}: {
  screenOptions?: BottomTabNavigationOptions;
  screenListeners?: Record<string, (...args: any[]) => void>;
  children?: React.ReactNode;
}) {
  const screens = screensOf<BottomTabNavigationOptions & { href?: null }>(children);
  return (
    <Tab.Navigator screenOptions={screenOptions} screenListeners={screenListeners as any}>
      {screens.map((s) => {
        const component = tabRoutes[s.name];
        if (!component) return null;
        const { href, ...options } = s.options ?? {};
        const hidden = href === null;
        return (
          <Tab.Screen
            key={s.name}
            name={s.name}
            component={component}
            options={hidden ? { ...options, tabBarItemStyle: { display: 'none' }, tabBarButton: () => null } : options}
          />
        );
      })}
    </Tab.Navigator>
  );
}
Tabs.Screen = TabsScreen;
