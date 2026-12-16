import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type ReactNode
} from "react";
import type { UiEffectsMode } from "../host";

/** 一体化写意湿墨水柱固定几何常量 */
const SPINE_W = 48;
const CAP_R = 16;
const PAD_Y = 20;
/** 行高设为 42px，配合 15px 叶瓣半高在相邻行间预留 12px 凹颈缓冲，确保多行并行过渡绝不自交 */
const ROW_H = 42;
const LOBE_HALF_H = 15;
const LABEL_START_X = 46;
const LABEL_RIGHT_PAD = 26;
const BEAD_CANVAS_EXTRA = 28;
/** 四周预留 8px 渗墨与有机写意弧度画布缓冲区，确保外晕绝不被 SVG 视口裁切 */
const BLEED_PAD = 8;

export interface LiquidRailLobe {
  /** 该行水滴叶瓣的垂直中心坐标（包含 originY 偏移） */
  centerY: number;
  /** 该行当前实时水平向右凸起偏移量（0 表示完全收起） */
  protrusion: number;
  /** 该行自适应文字宽度对应的目标凸起偏移量 */
  targetProtrusion: number;
  /** 连续水波动画时间（秒；0 表示静态无水波） */
  waveTime: number;
  /** 行间水波相位差，避免所有行同步机械起伏 */
  phaseOffset?: number | undefined;
}

export interface LiquidRailPathParams {
  /** 侧栏条目总数 */
  itemCount: number;
  /** 当前处于展开或回收过程中的各行水滴叶瓣集合 */
  lobes: LiquidRailLobe[];
  /** 水柱本体左上角 X 原点偏移（默认 BLEED_PAD = 8） */
  originX?: number | undefined;
  /** 水柱本体左上角 Y 原点偏移（默认 BLEED_PAD = 8） */
  originY?: number | undefined;
  /** 是否开启有机写意垂露边缘（默认 true；省电降级模式可置为 false） */
  organic?: boolean | undefined;
  /** 竖条基础宽度（默认 48） */
  spineWidth?: number | undefined;
  /** 四角主圆角半径（默认 16） */
  capRadius?: number | undefined;
  /** 上下内边距（默认 20） */
  padY?: number | undefined;
  /** 单行高度（默认 42） */
  rowHeight?: number | undefined;
  /** 水滴凸起叶瓣半高（默认 15） */
  lobeHalfHeight?: number | undefined;
}

export interface LiquidSatelliteBead {
  /** 卫星小水珠圆心 X 坐标 */
  cx: number;
  /** 卫星小水珠圆心 Y 坐标 */
  cy: number;
  /** 卫星小水珠半径 */
  r: number;
  /** 卫星小水珠不透明度（0..1） */
  opacity: number;
}

export interface LiquidRailItem {
  /** 条目唯一标识 */
  id: string;
  /** 悬浮水滴展开时展示的中文标签 */
  label: string;
  /** 图标节点 */
  icon: ReactNode;
  /** 无障碍标签 */
  ariaLabel: string;
  /** 悬浮提示文案 */
  title?: string | undefined;
  /** 是否处于激活状态 */
  active?: boolean | undefined;
  /** 开关语义按下状态 */
  ariaPressed?: boolean | undefined;
  /** 点击回调 */
  onClick?: (() => void) | undefined;
  /** 自定义渲染槽位（如 PopoverMenu 触发器，透传卷轴文字样式与测宽引用） */
  renderCustom?:
    | ((slot: {
        expanded: boolean;
        onFocusTrigger: () => void;
        labelStyle: CSSProperties;
        labelTextRef: (el: HTMLSpanElement | null) => void;
      }) => ReactNode)
    | undefined;
}

export interface LiquidRailProps {
  /** 侧栏功能项列表 */
  items: LiquidRailItem[];
  /** 特效模式：liquid 开启写意湿墨水波与微珠，reduced 瞬间静止切换 */
  uiEffects?: UiEffectsMode | undefined;
  /** 外部锁定展开的行 ID（优先级高于 lockedIndex） */
  lockedId?: string | null | undefined;
  /** 外部锁定展开的行索引（如弹出文件菜单期间锁定第 0 项） */
  lockedIndex?: number | null | undefined;
  /** 导航无障碍标签 */
  ariaLabel?: string | undefined;
}

interface ResolvedLobeGeometry {
  lobe: LiquidRailLobe;
  bh: number;
  yTop: number;
  yBot: number;
  fyTop: number;
  fyBot: number;
}

function fmt(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : "0.00";
}

/** 根据字符宽窄估算文本默认渲染宽度，供首帧及非浏览测宽环境兜底 */
function estimateLabelWidth(label: string): number {
  let width = 0;
  for (const ch of label) {
    width += ch.charCodeAt(0) <= 0x7f ? 7.5 : 13;
  }
  return Math.max(28, Math.ceil(width));
}

/** 计算柱身左缘柔和写意弧线偏移（首尾端自然归零） */
function organicLeftOffset(y: number, originY: number, H: number): number {
  const t = Math.max(0, Math.min(1, (y - originY) / Math.max(1, H)));
  const taper = Math.sin(t * Math.PI);
  const wave =
    Math.sin(t * Math.PI * 2.1 + 0.45) * 1.45 -
    Math.cos(t * Math.PI * 4.2) * 0.48;
  return taper * wave;
}

/** 计算柱身右缘柔和写意弧线偏移（首尾端自然归零） */
function organicRightOffset(y: number, originY: number, H: number): number {
  const t = Math.max(0, Math.min(1, (y - originY) / Math.max(1, H)));
  const taper = Math.sin(t * Math.PI);
  const wave =
    Math.cos(t * Math.PI * 1.85 + 0.25) * 1.35 +
    Math.sin(t * Math.PI * 3.8 + 1.1) * 0.42;
  return taper * wave;
}

function computeWaveOffset(
  dx: number,
  s: number,
  side: 1 | -1,
  lobe: LiquidRailLobe
): number {
  const targetP = Math.max(24, lobe.targetProtrusion);
  const prog = Math.min(1, Math.max(0, lobe.protrusion / targetP));
  const beadCount = Math.max(2, Math.round(targetP / 24));
  const beadPitch = targetP / beadCount;
  const phase = lobe.phaseOffset ?? 0;

  // 起点与尖端平滑衰减到 0，确保与凹颈和右端圆弧一阶连续衔接
  const taper =
    Math.sin(Math.PI * Math.min(1, s * 3.2) * 0.5) *
    Math.sin(Math.PI * Math.min(1, (1 - s) * 3.2) * 0.5);

  // 展开过程中呈现多水珠逐颗串联鼓出感，完全展平后保留温和珠节弧度
  const beadWave = Math.cos((dx / beadPitch) * Math.PI * 2 - Math.PI);
  const beadAmp = 1.25 + (1 - prog) * 1.35;

  // 低幅双频表面张力水波（仅在液态动效运行期间启用）
  const ripple =
    lobe.waveTime > 0
      ? Math.sin(dx * 0.18 - lobe.waveTime * 3.4 + side * 0.95 + phase) * 0.9 +
        Math.sin(dx * 0.31 + lobe.waveTime * 2.3 - side * 0.65 + phase) * 0.42
      : 0;

  return taper * (beadWave * beadAmp + ripple);
}

/** 使用二次贝塞尔中点样条将采样点序列拼为光滑曲线片段 */
function appendSmoothSpline(
  segments: string[],
  points: ReadonlyArray<{ x: number; y: number }>
): void {
  if (points.length < 2) {
    return;
  }
  if (points.length === 2) {
    const end = points[1]!;
    segments.push(`L ${fmt(end.x)} ${fmt(end.y)}`);
    return;
  }
  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = points[i]!;
    const next = points[i + 1]!;
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    segments.push(`Q ${fmt(curr.x)} ${fmt(curr.y)} ${fmt(midX)} ${fmt(midY)}`);
  }
  const secondLast = points[points.length - 2]!;
  const last = points[points.length - 1]!;
  segments.push(
    `Q ${fmt(secondLast.x)} ${fmt(secondLast.y)} ${fmt(last.x)} ${fmt(last.y)}`
  );
}

/** 沿垂直区间构造柔和写意水墨曲线，替代生硬直边 */
function appendOrganicVerticalWall(
  segments: string[],
  xAtY: (y: number) => number,
  yStart: number,
  yEnd: number,
  organic: boolean
): void {
  const dist = Math.abs(yEnd - yStart);
  if (!organic || dist < 3) {
    segments.push(`L ${fmt(xAtY(yEnd))} ${fmt(yEnd)}`);
    return;
  }
  const steps = Math.max(3, Math.ceil(dist / 12));
  const points: Array<{ x: number; y: number }> = [];
  for (let k = 0; k <= steps; k += 1) {
    const y = yStart + ((yEnd - yStart) * k) / steps;
    points.push({ x: xAtY(y), y });
  }
  appendSmoothSpline(segments, points);
}

/**
 * 构建融合「写意垂露竖柱」与「多行独立多珠动态水滴」的单一连续闭合 SVG 路径：
 * - organic=true 时柱身左右呈现毛笔垂露般的柔和有机张力弧度，打破规整几何矩形；
 * - 允许前一行水滴正在收回的同时，另一行水滴独立向右展开且永不自交。
 */
export function buildLiquidRailPath({
  itemCount,
  lobes,
  originX = BLEED_PAD,
  originY = BLEED_PAD,
  organic = true,
  spineWidth = SPINE_W,
  capRadius = CAP_R,
  padY = PAD_Y,
  rowHeight = ROW_H,
  lobeHalfHeight = LOBE_HALF_H
}: LiquidRailPathParams): string {
  const safeCount = Math.max(1, itemCount);
  const H = padY * 2 + safeCount * rowHeight;
  const r = Math.min(capRadius, spineWidth / 2, H / 2);

  const leftWallX = (y: number) =>
    originX + (organic ? organicLeftOffset(y, originY, H) : 0);
  const rightWallX = (y: number) =>
    originX + spineWidth + (organic ? organicRightOffset(y, originY, H) : 0);

  const topCapY = originY;
  const botCapY = originY + H;
  const topRightCapEndX = rightWallX(originY + r);
  const botRightCapStartX = rightWallX(originY + H - r);
  const botLeftCapEndX = leftWallX(originY + H - r);

  const sortedLobes = lobes
    .filter((lobe) => lobe.protrusion > 0.5)
    .slice()
    .sort((a, b) => a.centerY - b.centerY);

  if (sortedLobes.length === 0 && !organic) {
    return [
      `M ${fmt(originX + r)} ${fmt(topCapY)}`,
      `H ${fmt(originX + spineWidth - r)}`,
      `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(originX + spineWidth)} ${fmt(originY + r)}`,
      `V ${fmt(originY + H - r)}`,
      `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(originX + spineWidth - r)} ${fmt(botCapY)}`,
      `H ${fmt(originX + r)}`,
      `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(originX)} ${fmt(originY + H - r)}`,
      `V ${fmt(originY + r)}`,
      `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(originX + r)} ${fmt(topCapY)} Z`
    ].join(" ");
  }

  const bhBase = Math.min(lobeHalfHeight, Math.max(4, H / 2 - r - 2));
  const resolved: ResolvedLobeGeometry[] = sortedLobes.map((lobe) => {
    const minYTop = originY + r + 2;
    const maxYTop = Math.max(minYTop, originY + H - r - 2 - bhBase * 2);
    const yTop = Math.max(minYTop, Math.min(maxYTop, lobe.centerY - bhBase));
    const yBot = yTop + bhBase * 2;
    return {
      lobe,
      bh: bhBase,
      yTop,
      yBot,
      fyTop: 0,
      fyBot: 0
    };
  });

  // 根据上下边界与相邻叶瓣净间距钳制凹颈，彻底避免多叶瓣并发时路径重叠
  for (let i = 0; i < resolved.length; i += 1) {
    const curr = resolved[i]!;
    const prev = i > 0 ? resolved[i - 1] : undefined;
    const next = i < resolved.length - 1 ? resolved[i + 1] : undefined;

    const topGap = prev
      ? Math.max(0, curr.yTop - prev.yBot) * 0.46
      : curr.yTop - (originY + r);
    const botGap = next
      ? Math.max(0, next.yTop - curr.yBot) * 0.46
      : originY + H - r - curr.yBot;

    curr.fyTop = Math.max(0, Math.min(11, curr.lobe.protrusion * 0.32, topGap));
    curr.fyBot = Math.max(0, Math.min(11, curr.lobe.protrusion * 0.32, botGap));
  }

  const segments: string[] = [
    `M ${fmt(originX + r)} ${fmt(topCapY)}`,
    organic
      ? `Q ${fmt(originX + spineWidth * 0.5)} ${fmt(topCapY - 0.8)} ${fmt(originX + spineWidth - r)} ${fmt(topCapY)}`
      : `H ${fmt(originX + spineWidth - r)}`,
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(topRightCapEndX)} ${fmt(originY + r)}`
  ];

  let cursorY = originY + r;

  for (const item of resolved) {
    const { lobe, bh, yTop, yBot, fyTop, fyBot } = item;
    const p = Math.max(0.5, lobe.protrusion);
    const neckX = Math.min(11, p * 0.24);
    const topAnchorY = yTop - fyTop;
    const botAnchorY = yBot + fyBot;
    const topAnchorX = rightWallX(topAnchorY);
    const botAnchorX = rightWallX(botAnchorY);
    const spineEdgeTop = rightWallX(yTop);
    const spineEdgeBot = rightWallX(yBot);
    const xStartTop = spineEdgeTop + neckX;
    const xStartBot = spineEdgeBot + neckX;
    const phase = lobe.phaseOffset ?? 0;

    appendOrganicVerticalWall(
      segments,
      rightWallX,
      cursorY,
      topAnchorY,
      organic
    );
    segments.push(
      `C ${fmt(topAnchorX)} ${fmt(yTop - fyTop * 0.35)} ${fmt(spineEdgeTop + neckX * 0.35)} ${fmt(yTop)} ${fmt(xStartTop)} ${fmt(yTop)}`
    );

    if (p - neckX <= bh + 3) {
      const rx = Math.max(0.6, p - neckX);
      segments.push(
        `A ${fmt(rx)} ${fmt(bh)} 0 0 1 ${fmt(xStartBot)} ${fmt(yBot)}`
      );
    } else {
      const xTipBase = originX + spineWidth + p - bh;
      const span = Math.max(4, xTipBase - xStartTop);
      const samples = Math.max(6, Math.min(14, Math.round(span / 6)));

      const topPoints: Array<{ x: number; y: number }> = [];
      for (let k = 0; k <= samples; k += 1) {
        const s = k / samples;
        const x = xStartTop + span * s;
        const offset = computeWaveOffset(
          x - (originX + spineWidth),
          s,
          1,
          lobe
        );
        topPoints.push({ x, y: yTop - offset });
      }
      appendSmoothSpline(segments, topPoints);

      const tipBreath =
        lobe.waveTime > 0 ? Math.sin(lobe.waveTime * 2.8 + phase) * 1.25 : 0;
      const rxTip = Math.max(4, bh + tipBreath * 0.45);
      segments.push(
        `A ${fmt(rxTip)} ${fmt(bh)} 0 0 1 ${fmt(xTipBase)} ${fmt(yBot)}`
      );

      const bottomSpan = Math.max(4, xTipBase - xStartBot);
      const bottomPoints: Array<{ x: number; y: number }> = [];
      for (let k = 0; k <= samples; k += 1) {
        const s = 1 - k / samples;
        const x = xStartBot + bottomSpan * s;
        const offset = computeWaveOffset(
          x - (originX + spineWidth),
          s,
          -1,
          lobe
        );
        bottomPoints.push({ x, y: yBot + offset });
      }
      appendSmoothSpline(segments, bottomPoints);
    }

    segments.push(
      `C ${fmt(spineEdgeBot + neckX * 0.35)} ${fmt(yBot)} ${fmt(botAnchorX)} ${fmt(yBot + fyBot * 0.35)} ${fmt(botAnchorX)} ${fmt(botAnchorY)}`
    );
    cursorY = botAnchorY;
  }

  appendOrganicVerticalWall(
    segments,
    rightWallX,
    cursorY,
    originY + H - r,
    organic
  );

  // 底部垂露：略显丰润自然收笔
  segments.push(
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(originX + spineWidth - r)} ${fmt(botCapY)}`
  );
  if (organic) {
    segments.push(
      `Q ${fmt(originX + spineWidth * 0.5)} ${fmt(botCapY + 1.4)} ${fmt(originX + r)} ${fmt(botCapY)}`
    );
  } else {
    segments.push(`H ${fmt(originX + r)}`);
  }
  segments.push(
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(botLeftCapEndX)} ${fmt(originY + H - r)}`
  );

  appendOrganicVerticalWall(
    segments,
    leftWallX,
    originY + H - r,
    originY + r,
    organic
  );

  segments.push(
    `A ${fmt(r)} ${fmt(r)} 0 0 1 ${fmt(originX + r)} ${fmt(topCapY)} Z`
  );

  return segments.join(" ");
}

/**
 * 根据各行实时凸起与水波状态生成前端卫星小墨珠，强化“多水珠逐个展开”与表面呼吸动态感。
 * 当 waveTime === 0（省电降级模式）时不生成卫星微珠。
 */
export function buildLiquidSatelliteBeads(
  lobes: LiquidRailLobe[],
  spineRightX = BLEED_PAD + SPINE_W
): LiquidSatelliteBead[] {
  const beads: LiquidSatelliteBead[] = [];

  for (const lobe of lobes) {
    if (lobe.waveTime <= 0 || lobe.protrusion <= 10) {
      continue;
    }

    const phase = lobe.phaseOffset ?? 0;
    const targetP = Math.max(24, lobe.targetProtrusion);
    const prog = Math.min(1.05, lobe.protrusion / targetP);
    const fadeIn = Math.min(1, (lobe.protrusion - 10) / 14);

    // 主前导墨珠：展开过程中较饱满，抵达停驻后轻柔靠近前沿上下呼吸
    const leadGap =
      3.5 +
      (1 - Math.min(1, prog)) * 5.5 +
      Math.sin(lobe.waveTime * 3.1 + phase) * 1.4;
    const primaryRadius = Math.max(
      1.8,
      3.9 - Math.min(1, prog) * 1.3 + Math.sin(lobe.waveTime * 2.5 + phase) * 0.35
    );
    const primaryCx = spineRightX + lobe.protrusion + leadGap + primaryRadius;
    const primaryCy = lobe.centerY + Math.sin(lobe.waveTime * 2.1 + phase) * 1.6;

    beads.push({
      cx: primaryCx,
      cy: primaryCy,
      r: primaryRadius,
      opacity: fadeIn * 0.96
    });

    // 次微珠：仅在快速展开或回弹中段涌现，引导水珠串联铺开
    const midWindow = Math.max(0, Math.min(1, (prog - 0.12) / 0.8));
    const midArc = Math.sin(midWindow * Math.PI);
    if (midArc > 0.08) {
      const secondaryRadius = 1.4 + midArc * 1.2;
      beads.push({
        cx: primaryCx + primaryRadius + 3.5 + midArc * 4.5,
        cy: lobe.centerY + Math.cos(lobe.waveTime * 3.4 + phase) * 2.2,
        r: secondaryRadius,
        opacity: midArc * 0.9
      });
    }
  }

  return beads;
}

/**
 * 一体成型写意湿墨水滴玻璃左侧工具轨：
 * - 宣纸写意垂露竖柱 + 纸纹微渗墨晕边（浅色为白纸湿墨迹，深色为黑砚凝月露）；
 * - 自适应文字长度 + 以左侧水柱为轴的卷轴式同步裁切展开；
 * - 行间独立收回与独立多珠展开，动态表面张力边缘，`reduced` 模式立即静止切换。
 */
interface RailSlot {
  id: string;
  item: LiquidRailItem;
  exiting: boolean;
  presence: number;
  presenceVelocity: number;
  protrusion: number;
  protrusionVelocity: number;
  phaseOffset: number;
}

function mergeRailSlots(
  prevSlots: RailSlot[],
  nextItems: LiquidRailItem[],
  reduced: boolean
): RailSlot[] {
  if (reduced) {
    return nextItems.map((item, i) => ({
      id: item.id,
      item,
      exiting: false,
      presence: 1,
      presenceVelocity: 0,
      protrusion: 0,
      protrusionVelocity: 0,
      phaseOffset: i * 1.37
    }));
  }

  const nextIdSet = new Set(nextItems.map((item) => item.id));
  const prevById = new Map(prevSlots.map((slot) => [slot.id, slot]));
  const firstSurvivingIndex = prevSlots.findIndex((s) => nextIdSet.has(s.id));
  const leadingExiting: RailSlot[] = [];
  const exitingBefore = new Map<string, RailSlot[]>();
  const tailExiting: RailSlot[] = [];

  if (firstSurvivingIndex === -1) {
    for (const slot of prevSlots) {
      if (slot.presence > 0.02) {
        tailExiting.push({ ...slot, exiting: true });
      }
    }
  } else {
    for (let i = 0; i < firstSurvivingIndex; i += 1) {
      const slot = prevSlots[i]!;
      if (slot.presence > 0.02) {
        leadingExiting.push({ ...slot, exiting: true });
      }
    }
    let pendingMiddle: RailSlot[] = [];
    for (let i = firstSurvivingIndex; i < prevSlots.length; i += 1) {
      const slot = prevSlots[i]!;
      if (nextIdSet.has(slot.id)) {
        if (pendingMiddle.length > 0) {
          exitingBefore.set(slot.id, pendingMiddle);
          pendingMiddle = [];
        }
      } else if (slot.presence > 0.02) {
        pendingMiddle.push({ ...slot, exiting: true });
      }
    }
    tailExiting.push(...pendingMiddle);
  }

  const merged: RailSlot[] = [...leadingExiting];
  nextItems.forEach((item, index) => {
    const pre = exitingBefore.get(item.id);
    if (pre) {
      merged.push(...pre);
    }
    const existing = prevById.get(item.id);
    if (existing) {
      merged.push({
        ...existing,
        item,
        exiting: false
      });
    } else {
      merged.push({
        id: item.id,
        item,
        exiting: false,
        presence: prevSlots.length === 0 ? 1 : 0.04,
        presenceVelocity: 0,
        protrusion: 0,
        protrusionVelocity: 0,
        phaseOffset: (prevSlots.length + index) * 1.37
      });
    }
  });

  if (tailExiting.length > 0) {
    merged.push(...tailExiting);
  }

  return merged;
}

export function LiquidRail({
  items,
  uiEffects = "liquid",
  lockedId: explicitLockedId = null,
  lockedIndex = null,
  ariaLabel = "快捷工具侧轨"
}: LiquidRailProps) {
  const uid = useId().replace(/:/g, "");
  const fillGradId = `md-liquid-fill-${uid}`;
  const sheenGradId = `md-liquid-sheen-${uid}`;
  const bloomGradId = `md-liquid-bloom-${uid}`;
  const clipPathId = `md-liquid-clip-${uid}`;
  const bleedFilterId = `md-liquid-bleed-${uid}`;

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const leaveTimerRef = useRef<number | null>(null);
  const labelTextRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const [measuredWidths, setMeasuredWidths] = useState<Record<string, number>>(
    {}
  );
  const measuredWidthsRef = useRef<Record<string, number>>({});
  measuredWidthsRef.current = measuredWidths;

  const slotsRef = useRef<RailSlot[] | null>(null);
  if (slotsRef.current === null) {
    slotsRef.current = mergeRailSlots([], items, true);
  }
  const waveTimeRef = useRef(0);

  const activeCount = items.length;
  const fallbackLockedId =
    lockedIndex !== null &&
    lockedIndex !== undefined &&
    lockedIndex >= 0 &&
    lockedIndex < activeCount
      ? items[lockedIndex]?.id ?? null
      : null;
  const resolvedLockedId =
    explicitLockedId && items.some((it) => it.id === explicitLockedId)
      ? explicitLockedId
      : fallbackLockedId;

  const targetId =
    hoveredId && items.some((it) => it.id === hoveredId)
      ? hoveredId
      : resolvedLockedId;
  const isLockedHoldOnly =
    Boolean(resolvedLockedId) &&
    targetId === resolvedLockedId &&
    hoveredId !== resolvedLockedId;

  // 实测各行标签真实宽度（保留估算兜底），确保每行水滴长度紧贴文字
  useLayoutEffect(() => {
    const measure = () => {
      const next: Record<string, number> = {};
      let changed = false;

      items.forEach((item) => {
        const el = labelTextRefs.current[item.id];
        if (!el) {
          return;
        }
        const rawWidth = Math.max(
          el.getBoundingClientRect().width,
          el.scrollWidth
        );
        if (rawWidth > 0) {
          const rounded = Math.ceil(rawWidth);
          next[item.id] = rounded;
          if (measuredWidthsRef.current[item.id] !== rounded) {
            changed = true;
          }
        }
      });

      if (changed) {
        setMeasuredWidths((prev) => ({ ...prev, ...next }));
      }
    };

    measure();

    let cancelled = false;
    const fontsReady =
      typeof document !== "undefined" ? document.fonts?.ready : undefined;
    if (fontsReady) {
      void fontsReady.then(() => {
        if (!cancelled) {
          measure();
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [items]);

  const targetProtrusionsMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const slot of slotsRef.current ?? []) {
      const w = measuredWidths[slot.id] ?? estimateLabelWidth(slot.item.label);
      map[slot.id] = Math.max(
        46,
        Math.ceil(LABEL_START_X + w + LABEL_RIGHT_PAD - SPINE_W)
      );
    }
    for (const item of items) {
      const w = measuredWidths[item.id] ?? estimateLabelWidth(item.label);
      map[item.id] = Math.max(
        46,
        Math.ceil(LABEL_START_X + w + LABEL_RIGHT_PAD - SPINE_W)
      );
    }
    return map;
  }, [items, measuredWidths]);

  const [renderState, setRenderState] = useState<{
    slots: Array<{
      id: string;
      item: LiquidRailItem;
      exiting: boolean;
      presence: number;
      protrusion: number;
      phaseOffset: number;
    }>;
    waveTime: number;
  }>(() => ({
    slots: (slotsRef.current ?? []).map((slot) => ({
      id: slot.id,
      item: slot.item,
      exiting: slot.exiting,
      presence: slot.presence,
      protrusion:
        uiEffects === "reduced" && slot.id === targetId
          ? (targetProtrusionsMap[slot.id] ?? 76)
          : slot.protrusion,
      phaseOffset: slot.phaseOffset
    })),
    waveTime: 0
  }));

  const clearLeaveTimer = () => {
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
  };

  const scheduleLeave = () => {
    clearLeaveTimer();
    leaveTimerRef.current = window.setTimeout(() => {
      setHoveredId(null);
      leaveTimerRef.current = null;
    }, 45);
  };

  useEffect(() => {
    return () => {
      clearLeaveTimer();
    };
  }, []);

  useLayoutEffect(() => {
    const merged = mergeRailSlots(
      slotsRef.current ?? [],
      items,
      uiEffects === "reduced"
    );
    if (uiEffects === "reduced") {
      waveTimeRef.current = 0;
      for (const slot of merged) {
        slot.presence = 1;
        slot.presenceVelocity = 0;
        slot.protrusion =
          slot.id === targetId ? (targetProtrusionsMap[slot.id] ?? 76) : 0;
        slot.protrusionVelocity = 0;
      }
    }
    slotsRef.current = merged;
    setRenderState({
      slots: merged.map((s) => ({
        id: s.id,
        item: s.item,
        exiting: s.exiting,
        presence: s.presence,
        protrusion: s.protrusion,
        phaseOffset: s.phaseOffset
      })),
      waveTime: waveTimeRef.current
    });
  }, [items, uiEffects, targetId, targetProtrusionsMap]);

  useEffect(() => {
    if (uiEffects === "reduced") {
      return;
    }

    const currentSlots = slotsRef.current ?? [];
    const needsLoop =
      targetId !== null ||
      currentSlots.some(
        (s) =>
          s.protrusion > 0.35 ||
          s.exiting ||
          Math.abs(1 - s.presence) > 0.015
      );
    if (!needsLoop) {
      return;
    }

    let frameId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      if (typeof document !== "undefined" && document.hidden) {
        frameId = window.requestAnimationFrame(step);
        lastTime = now;
        return;
      }

      const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const slots = slotsRef.current ?? [];
      // 仅主动悬停期间保持连续微水波；纯菜单锁定到位后立即停帧省电
      const activeHover = targetId !== null && !isLockedHoldOnly;
      let anyActive = activeHover;
      let anyHorizontalWave = activeHover;
      const survivors: RailSlot[] = [];

      for (const slot of slots) {
        // 1. 纵向出现度弹簧（负责编辑区展开/收起时水柱平滑伸长与收缩）
        const presenceGoal = slot.exiting ? 0 : 1;
        const pStiff = slot.exiting ? 260 : 210;
        const pDamp = slot.exiting ? 24 : 20;
        const pForce = (presenceGoal - slot.presence) * pStiff;
        slot.presenceVelocity =
          (slot.presenceVelocity + pForce * dt) * Math.exp(-pDamp * dt);
        slot.presence += slot.presenceVelocity * dt;

        if (slot.exiting) {
          if (slot.presence <= 0.015) {
            continue;
          }
          slot.presence = Math.max(0, slot.presence);
          anyActive = true;
        } else {
          if (
            Math.abs(1 - slot.presence) <= 0.012 &&
            Math.abs(slot.presenceVelocity) <= 0.04
          ) {
            slot.presence = 1;
            slot.presenceVelocity = 0;
          } else {
            slot.presence = Math.min(1.06, Math.max(0, slot.presence));
            anyActive = true;
          }
        }

        // 2. 横向水滴凸起弹簧
        const targetP = targetProtrusionsMap[slot.id] ?? 76;
        const hGoal = !slot.exiting && slot.id === targetId ? targetP : 0;
        const isExpanding = hGoal > 0;
        const hStiff = isExpanding ? 210 : 280;
        const hDamp = isExpanding ? 17 : 28;
        const hForce = (hGoal - slot.protrusion) * hStiff;
        slot.protrusionVelocity =
          (slot.protrusionVelocity + hForce * dt) * Math.exp(-hDamp * dt);
        slot.protrusion += slot.protrusionVelocity * dt;

        if (isExpanding) {
          slot.protrusion = Math.min(hGoal * 1.07, Math.max(0, slot.protrusion));
        } else if (
          slot.protrusion <= 0.35 &&
          Math.abs(slot.protrusionVelocity) < 1.2
        ) {
          slot.protrusion = 0;
          slot.protrusionVelocity = 0;
        } else {
          slot.protrusion = Math.max(0, slot.protrusion);
        }

        if (
          slot.protrusion > 0.35 ||
          Math.abs(hGoal - slot.protrusion) > 0.35 ||
          Math.abs(slot.protrusionVelocity) > 0.8
        ) {
          anyActive = true;
          anyHorizontalWave = true;
        }

        survivors.push(slot);
      }

      slotsRef.current = survivors;

      if (anyHorizontalWave) {
        waveTimeRef.current += dt;
      } else {
        waveTimeRef.current = 0;
      }

      setRenderState({
        slots: survivors.map((s) => ({
          id: s.id,
          item: s.item,
          exiting: s.exiting,
          presence: s.presence,
          protrusion: s.protrusion,
          phaseOffset: s.phaseOffset
        })),
        waveTime: waveTimeRef.current
      });

      if (anyActive) {
        frameId = window.requestAnimationFrame(step);
      }
    };

    frameId = window.requestAnimationFrame(step);
    return () => {
      if (frameId !== 0) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [items, targetId, isLockedHoldOnly, uiEffects, targetProtrusionsMap]);

  const slots = renderState.slots;
  if (slots.length === 0) {
    return null;
  }

  const maxTargetProtrusion = Object.values(targetProtrusionsMap).reduce(
    (max, val) => Math.max(max, val),
    76
  );
  const effectiveCount = Math.max(
    1,
    slots.reduce((sum, s) => sum + s.presence, 0)
  );
  const totalWidth = BLEED_PAD + SPINE_W + maxTargetProtrusion + BEAD_CANVAS_EXTRA;
  const totalHeight = BLEED_PAD * 2 + PAD_Y * 2 + effectiveCount * ROW_H;

  let cursorY = BLEED_PAD + PAD_Y;
  const lobes: LiquidRailLobe[] = slots.map((slot) => {
    const slotH = ROW_H * slot.presence;
    const centerY = cursorY + slotH * 0.5;
    cursorY += slotH;
    return {
      centerY,
      protrusion: slot.protrusion,
      targetProtrusion: targetProtrusionsMap[slot.id] ?? 76,
      waveTime: renderState.waveTime,
      phaseOffset: slot.phaseOffset
    };
  });

  const isLiquid = uiEffects === "liquid";
  const pathD = buildLiquidRailPath({
    itemCount: effectiveCount,
    lobes,
    originX: BLEED_PAD,
    originY: BLEED_PAD,
    organic: isLiquid
  });
  const satelliteBeads = isLiquid
    ? buildLiquidSatelliteBeads(lobes, BLEED_PAD + SPINE_W)
    : [];

  const handleNavBlur = (event: FocusEvent<HTMLElement>) => {
    const related = event.relatedTarget as Node | null;
    if (!related || !event.currentTarget.contains(related)) {
      clearLeaveTimer();
      setHoveredId(null);
    }
  };

  return (
    <nav
      className="md-ui-liquid-rail"
      aria-label={ariaLabel}
      style={{ width: totalWidth, height: totalHeight }}
      onBlur={handleNavBlur}
    >
      {/* 底层 1：严格随有机水墨轮廓动态裁切的毛玻璃背景模糊层 */}
      <div
        className="md-ui-liquid-rail__backdrop"
        aria-hidden="true"
        style={{ clipPath: `path("${pathD}")` }}
      />

      {/* 底层 2：宣纸微渗墨晕外缘 + 一体成型写意液态水墨轮廓 + 镜面卫星墨珠 */}
      <svg
        className="md-ui-liquid-rail__svg"
        width={totalWidth}
        height={totalHeight}
        viewBox={`0 0 ${totalWidth} ${totalHeight}`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={fillGradId} x1="0%" y1="15%" x2="100%" y2="85%">
            <stop offset="0%" stopColor="var(--md-ui-liquid-rail-stop-1)" />
            <stop offset="50%" stopColor="var(--md-ui-liquid-rail-stop-2)" />
            <stop offset="100%" stopColor="var(--md-ui-liquid-rail-stop-3)" />
          </linearGradient>
          <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="var(--md-ui-liquid-rail-sheen)" />
            <stop offset="48%" stopColor="transparent" />
            <stop offset="100%" stopColor="var(--md-ui-liquid-rail-sheen)" />
          </linearGradient>
          <radialGradient id={bloomGradId} cx="35%" cy="50%" r="65%">
            <stop offset="0%" stopColor="var(--md-ui-liquid-rail-bloom-core)" />
            <stop offset="52%" stopColor="var(--md-ui-liquid-rail-bloom-mid)" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
          <clipPath id={clipPathId}>
            <path d={pathD} />
          </clipPath>
          {isLiquid ? (
            <filter
              id={bleedFilterId}
              x="-20%"
              y="-14%"
              width="140%"
              height="128%"
              colorInterpolationFilters="sRGB"
            >
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.045 0.038"
                numOctaves={3}
                seed={7}
                result="paperGrain"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="paperGrain"
                scale={4.2}
                xChannelSelector="R"
                yChannelSelector="G"
                result="roughEdge"
              />
              <feGaussianBlur in="roughEdge" stdDeviation={2.1} />
            </filter>
          ) : null}
        </defs>

        {/* 外层宣纸淡墨渗边（仅作用于轮廓底晕，绝不影响正文与文字锐利度） */}
        {isLiquid ? (
          <path
            d={pathD}
            fill="var(--md-ui-liquid-rail-bleed)"
            stroke="var(--md-ui-liquid-rail-bleed)"
            strokeWidth={3.5}
            strokeLinejoin="round"
            filter={`url(#${bleedFilterId})`}
          />
        ) : null}

        <path
          d={pathD}
          fill={`url(#${fillGradId})`}
          stroke={`url(#${sheenGradId})`}
          strokeWidth={2.1}
          strokeLinejoin="round"
        />

        {isLiquid ? (
          <g clipPath={`url(#${clipPathId})`}>
            {lobes.map((lobe, index) =>
              lobe.protrusion > 4 ? (
                <ellipse
                  key={index}
                  cx={fmt(BLEED_PAD + SPINE_W + lobe.protrusion * 0.22)}
                  cy={fmt(lobe.centerY)}
                  rx={fmt(24 + lobe.protrusion * 0.85)}
                  ry={fmt(22 + lobe.protrusion * 0.22)}
                  fill={`url(#${bloomGradId})`}
                  opacity={Math.min(1, lobe.protrusion / 28).toFixed(2)}
                />
              ) : null
            )}
          </g>
        ) : null}

        <path
          d={pathD}
          fill="none"
          stroke="var(--md-ui-liquid-rail-stroke)"
          strokeWidth={1.15}
          strokeLinejoin="round"
        />

        {satelliteBeads.map((bead, index) => (
          <g key={index} opacity={bead.opacity.toFixed(2)}>
            <circle
              cx={fmt(bead.cx)}
              cy={fmt(bead.cy)}
              r={fmt(bead.r + 1.4)}
              fill="var(--md-ui-liquid-rail-bleed)"
              opacity="0.6"
            />
            <circle
              cx={fmt(bead.cx)}
              cy={fmt(bead.cy)}
              r={fmt(bead.r)}
              fill="var(--md-ui-liquid-rail-bead-fill)"
              stroke="var(--md-ui-liquid-rail-bead-stroke)"
              strokeWidth={0.95}
            />
            <circle
              cx={fmt(bead.cx - bead.r * 0.32)}
              cy={fmt(bead.cy - bead.r * 0.34)}
              r={fmt(Math.max(0.55, bead.r * 0.26))}
              fill="var(--md-ui-liquid-rail-bead-glint)"
            />
          </g>
        ))}
      </svg>

      {/* 顶层 3：各行独立按钮，支持纵向丝滑增删让位及水平水滴卷轴展开 */}
      <div
        className="md-ui-liquid-rail__items"
        style={{ paddingTop: BLEED_PAD + PAD_Y, paddingLeft: BLEED_PAD }}
      >
        {slots.map((slot) => {
          const item = slot.item;
          const rowP = slot.protrusion;
          const rowTargetP = targetProtrusionsMap[slot.id] ?? 76;
          const labelW =
            measuredWidths[slot.id] ?? estimateLabelWidth(item.label);
          const isRowTarget = !slot.exiting && targetId === slot.id;
          const isRowExpanded = rowP > 18;

          const revealedW = Math.max(0, rowP - 10);
          const clipRight = Math.max(0, labelW - revealedW);
          const labelOpacity =
            rowP > 6 ? Math.min(1, (rowP - 6) / 10) : 0;

          const labelStyle: CSSProperties = {
            clipPath: `inset(-4px ${clipRight.toFixed(1)}px -4px 0px)`,
            opacity: labelOpacity
          };

          const rowWidth =
            isRowTarget || rowP > 8 ? SPINE_W + rowTargetP : SPINE_W;
          const rowHeight = Math.max(0, ROW_H * slot.presence);
          const presenceFactor = Math.max(0, Math.min(1, slot.presence));
          const isTransitioningSlot = slot.exiting || presenceFactor < 0.99;

          const activateRow = () => {
            if (slot.exiting) {
              return;
            }
            clearLeaveTimer();
            setHoveredId(slot.id);
          };

          const setLabelTextRef = (el: HTMLSpanElement | null) => {
            labelTextRefs.current[slot.id] = el;
          };

          return (
            <div
              key={slot.id}
              className={[
                "md-ui-liquid-rail__row",
                isRowExpanded ? "is-row-expanded" : "",
                isRowTarget ? "is-row-target" : "",
                slot.exiting ? "is-row-exiting" : ""
              ]
                .filter(Boolean)
                .join(" ")}
              style={{
                height: `${rowHeight.toFixed(2)}px`,
                width: rowWidth,
                overflow: isTransitioningSlot ? "hidden" : undefined
              }}
              onPointerEnter={activateRow}
              onPointerLeave={scheduleLeave}
            >
              {slot.exiting ? (
                <div
                  className="md-ui-liquid-rail__ghost"
                  aria-hidden="true"
                  style={{
                    opacity: Math.max(0, Math.min(1, (presenceFactor - 0.1) / 0.9)),
                    transform: `scale(${(0.72 + 0.28 * presenceFactor).toFixed(3)})`
                  }}
                >
                  <span className="md-ui-liquid-rail__icon">{item.icon}</span>
                </div>
              ) : item.renderCustom ? (
                item.renderCustom({
                  expanded: isRowExpanded,
                  onFocusTrigger: activateRow,
                  labelStyle,
                  labelTextRef: setLabelTextRef
                })
              ) : (
                <button
                  type="button"
                  className={`md-ui-liquid-rail__btn${item.active ? " is-active" : ""}`}
                  aria-label={item.ariaLabel}
                  aria-pressed={item.ariaPressed}
                  title={item.title ?? item.label}
                  style={
                    isTransitioningSlot
                      ? {
                          opacity: Math.max(
                            0,
                            Math.min(1, (presenceFactor - 0.12) / 0.88)
                          ),
                          transform: `scale(${(0.76 + 0.24 * presenceFactor).toFixed(3)})`
                        }
                      : undefined
                  }
                  onFocus={activateRow}
                  onClick={item.onClick}
                >
                  <span className="md-ui-liquid-rail__icon">{item.icon}</span>
                  <span className="md-ui-liquid-rail__label" style={labelStyle}>
                    <span
                      ref={setLabelTextRef}
                      className="md-ui-liquid-rail__label-text"
                    >
                      {item.label}
                    </span>
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
