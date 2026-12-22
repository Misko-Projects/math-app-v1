import type {
  InteractionEvent,
  ItemFormat,
  ResponseValue,
  Tier,
  WidgetConfig,
} from '@number-island/shared';
import {
  Component,
  type ComponentType,
  type ErrorInfo,
  Fragment,
  type LazyExoticComponent,
  lazy,
  type ReactNode,
  Suspense,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { CHECK_CLASS, CheckLockContext } from './checkLock';
import { createDemoController, type WidgetDemo } from './demo';
import { GroupThousandsContext } from './numerals';
import { PlaceholderWidget } from './PlaceholderWidget';
import { widgetRegistry } from './registry';
import type { WidgetLoader, WidgetProps, WidgetRegistry } from './types';

type AnyWidget = ComponentType<WidgetProps<WidgetConfig>>;

/**
 * One lazy component per loader. A load that failed stays failed until the page loads again: the
 * bundler asks for a part's stylesheet only once, so a second try would show the widget unstyled.
 */
const lazyCache = new WeakMap<WidgetLoader, LazyExoticComponent<AnyWidget>>();

function lazyWidget(loader: WidgetLoader): LazyExoticComponent<AnyWidget> {
  let component = lazyCache.get(loader);
  if (!component) {
    component = lazy(loader as unknown as () => Promise<{ default: AnyWidget }>);
    lazyCache.set(loader, component);
  }
  return component;
}

function loaderFor(registry: WidgetRegistry, format: ItemFormat): WidgetLoader | undefined {
  return registry[format] as WidgetLoader | undefined;
}

/** Starts loading a format's widget ahead of time (06 §8: prefetch the recommended workshop). */
export function preloadWidget(format: ItemFormat, registry: WidgetRegistry = widgetRegistry): void {
  void loaderFor(registry, format)?.().catch(() => {});
}

export interface WidgetHostProps {
  config: WidgetConfig;
  tier: Tier;
  disabled?: boolean;
  onResponse: (response: ResponseValue) => void;
  onInteract?: (event: InteractionEvent) => void;
  /** A lesson's DemoController (createDemoController). Omit outside lessons. */
  demo?: WidgetDemo;
  /**
   * Identity of the item shown (e.g. the GeneratedItem's template id and seed). A new value
   * remounts the widget with fresh state, even when the format is the same: one widget instance
   * shows one item.
   */
  itemKey?: string | number;
  /** Override the registry (stories, tests). Defaults to the app's widgetRegistry. */
  registry?: WidgetRegistry;
  className?: string;
  /**
   * Called when an item's widget is mounted: its code has loaded and it is on screen (the
   * placeholder counts, for a format without a widget). Once per mounted instance.
   */
  onWidgetMount?: () => void;
  /**
   * Asked when the widget fails, before anything shows: true hands the error to the page's own
   * error boundary instead of showing the placeholder (the app reloads a tab older than the last
   * deploy, #302).
   */
  raises?: (error: unknown) => boolean;
  /**
   * After a wrong try (#34): every "check" button stays off until the child works on the item
   * again. Provided to the widgets as `CheckLockContext`.
   */
  checkLocked?: boolean;
  /**
   * The child's input on the widget, reported before the widget handles it: a pointer press, a
   * click (a switch or screen reader activates with a click alone) or a key that is not on a
   * "check" button (Enter, Tab and modifier keys excepted). Keys typed with nothing focused count
   * too: a widget's number pad takes them from the page. The caller lifts `checkLocked` on it for
   * a widget that does not trace a change, and stops a story's telling.
   */
  onAnswerInput?: () => void;
}

/** Keys that move focus or submit, and so never change an answer. */
const NOT_INPUT_KEYS = new Set(['Enter', 'Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape']);

/** Mounts with the widget beside it (inside its Suspense boundary), and says so. */
function Mounted({ onMount }: { onMount: (() => void) | undefined }) {
  const latest = useRef(onMount);
  latest.current = onMount;
  useEffect(() => {
    latest.current?.();
  }, []);
  return null;
}

interface BoundaryProps {
  fallback: ReactNode;
  raises: ((error: unknown) => boolean) | undefined;
  children: ReactNode;
}

interface BoundaryState {
  failure: { error: unknown } | null;
}

/**
 * Shows the placeholder if the widget throws, or throws on to the page when `raises` takes the
 * error. Keyed per item, so a new item starts clean.
 */
class WidgetErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { failure: null };
  /** Kept with the failure: a placeholder on screen never turns into an error later. */
  private raised: boolean | undefined;
  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { failure: { error } };
  }
  override componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('[ui] widget failed; showing the placeholder', error, info.componentStack);
  }
  override render() {
    const { failure } = this.state;
    if (!failure) return this.props.children;
    this.raised ??= this.props.raises?.(failure.error) ?? false;
    if (this.raised) throw failure.error;
    return this.props.fallback;
  }
}

const noop = () => {};

/**
 * Renders the registered widget for `config.format` with the registry props contract
 * (widgets/README.md). Unregistered formats, and widgets that fail to load or render, show the
 * PlaceholderWidget (unless `raises` takes the error). While a widget's chunk loads, the area stays
 * empty: child screens never show skeleton loaders (06 §8).
 */
export function WidgetHost({
  config,
  tier,
  disabled = false,
  onResponse,
  onInteract = noop,
  demo,
  itemKey,
  registry = widgetRegistry,
  className,
  onWidgetMount,
  raises,
  checkLocked = false,
  onAnswerInput,
}: WidgetHostProps) {
  const instanceKey = `${config.format}:${itemKey ?? ''}`;
  const fallbackDemo = useMemo(() => createDemoController(), []);
  const props: WidgetProps<WidgetConfig> = {
    config,
    tier,
    disabled,
    onResponse,
    onInteract,
    demo: demo ?? fallbackDemo,
  };
  const loader = loaderFor(registry, config.format);
  const placeholder = (
    <Fragment key={instanceKey}>
      <PlaceholderWidget {...props} />
      <Mounted onMount={onWidgetMount} />
    </Fragment>
  );
  let body: ReactNode = placeholder;
  if (loader) {
    const Widget = lazyWidget(loader);
    body = (
      <WidgetErrorBoundary key={instanceKey} fallback={placeholder} raises={raises}>
        <Suspense fallback={<div className="ni-widget__loading" />}>
          <Widget {...props} />
          <Mounted onMount={onWidgetMount} />
        </Suspense>
      </WidgetErrorBoundary>
    );
  }
  const input = (target: EventTarget | null, key?: string) => {
    if (!onAnswerInput || (key !== undefined && NOT_INPUT_KEYS.has(key))) return;
    if (target instanceof Element && target.closest(`.${CHECK_CLASS}`)) return;
    onAnswerInput();
  };
  const latestInput = useRef(input);
  latestInput.current = input;
  // Keys typed with nothing focused land on the page, where a widget's pad hears them.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target === document.body || e.target === document.documentElement)
        latestInput.current(e.target, e.key);
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div
      className={['ni-widget', className].filter(Boolean).join(' ')}
      data-format={config.format}
      data-tier={tier}
      data-registered={loader ? 'true' : 'false'}
      data-check-locked={checkLocked ? 'true' : undefined}
      onPointerDownCapture={(e) => input(e.target)}
      onClickCapture={(e) => input(e.target)}
      onKeyDownCapture={(e) => input(e.target, e.key)}
    >
      <CheckLockContext.Provider value={checkLocked}>
        <GroupThousandsContext.Provider value={config.groupThousands === true}>
          {body}
        </GroupThousandsContext.Provider>
      </CheckLockContext.Provider>
    </div>
  );
}
