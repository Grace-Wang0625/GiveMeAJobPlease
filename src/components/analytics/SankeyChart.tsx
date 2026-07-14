import { useMemo, useState, type MouseEvent } from 'react';
import { ANALYTICS_STAGE_COLORS } from '../../analytics/colors';
import {
  ANALYTICS_STAGE_ORDER,
  analyticsStageLabels,
  type AnalyticsStage,
  type SankeyData,
  type SankeyLink,
  type SankeyNode,
} from '../../analytics/types';

type SankeyChartProps = {
  data: SankeyData;
};

const chartWidth = 960;
const nodeWidth = 112;
const nodeHeight = 44;
const chartPaddingX = 42;
const chartPaddingY = 38;
const maxTooltipJobs = 6;

export function SankeyChart({ data }: SankeyChartProps) {
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<SankeyTooltipState | null>(null);
  const chartHeight = getChartHeight(data.nodes);
  const positionedNodes = useMemo(() => getPositionedNodes(data.nodes, chartHeight), [data.nodes, chartHeight]);
  const nodeById = new Map(positionedNodes.map((node) => [node.id, node]));
  const maxLinkValue = Math.max(1, ...data.links.map((link) => link.value));
  const summary = buildAccessibleSummary(data);

  return (
    <section className="rounded-md border border-slate-200 bg-white p-5 shadow-panel">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950">求职流程流向</h2>
          <p className="mt-1 text-sm text-slate-500">展示实际发生过的路径，不自动补齐缺失阶段。</p>
        </div>
      </div>

      {data.nodes.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
          当前范围内还没有流程记录。
        </div>
      ) : (
        <div className="relative mt-4 overflow-x-auto">
          <svg
            aria-label="求职流程流向图"
            className="min-w-[900px]"
            role="img"
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            onMouseLeave={() => {
              setHoveredLinkId(null);
              setTooltip(null);
            }}
          >
            <g fill="none">
              {data.links.map((link) => {
                const source = nodeById.get(link.source);
                const target = nodeById.get(link.target);

                if (!source || !target) {
                  return null;
                }

                return (
                  <SankeyPath
                    key={link.id}
                    isDimmed={Boolean(hoveredLinkId) && hoveredLinkId !== link.id}
                    isHovered={hoveredLinkId === link.id}
                    link={link}
                    maxLinkValue={maxLinkValue}
                    source={source}
                    target={target}
                    onTooltipChange={setTooltip}
                    onHover={setHoveredLinkId}
                  />
                );
              })}
            </g>
            <g>
              {positionedNodes.map((node) => (
                <g
                  key={node.id}
                  role="img"
                  tabIndex={0}
                  aria-label={`${node.label}：${node.value} 个岗位`}
                  onBlur={() => setTooltip(null)}
                  onFocus={() => setTooltip(getNodeTooltip(node, node.x, node.y))}
                  onMouseEnter={(event) => setTooltip(getNodeTooltip(node, getSvgPointerX(event), getSvgPointerY(event)))}
                >
                  <rect
                    fill={getStageFill(node.id)}
                    height={nodeHeight}
                    rx="6"
                    stroke={getStageStroke(node.id)}
                    strokeWidth="1.4"
                    width={nodeWidth}
                    x={node.x - nodeWidth / 2}
                    y={node.y - nodeHeight / 2}
                  />
                  <text
                    fill="#0f172a"
                    fontSize="13"
                    fontWeight="700"
                    textAnchor="middle"
                    x={node.x}
                    y={node.y - 2}
                  >
                    {node.label}
                  </text>
                  <text fill="#64748b" fontSize="12" textAnchor="middle" x={node.x} y={node.y + 16}>
                    {node.value} 个岗位
                  </text>
                </g>
              ))}
            </g>
          </svg>
          {tooltip ? <SankeyTooltip tooltip={tooltip} /> : null}
        </div>
      )}
      {summary ? <p className="mt-3 text-xs leading-5 text-slate-500">{summary}</p> : null}
    </section>
  );
}

type PositionedNode = SankeyNode & {
  x: number;
  y: number;
};

type SankeyTooltipState = {
  jobs: SankeyNode['jobs'];
  kind: 'link' | 'node';
  subtitle: string;
  title: string;
  x: number;
  y: number;
};

function SankeyPath({
  isDimmed,
  isHovered,
  link,
  maxLinkValue,
  onTooltipChange,
  onHover,
  source,
  target,
}: {
  isDimmed: boolean;
  isHovered: boolean;
  link: SankeyLink;
  maxLinkValue: number;
  onTooltipChange: (tooltip: SankeyTooltipState | null) => void;
  onHover: (linkId: string | null) => void;
  source: PositionedNode;
  target: PositionedNode;
}) {
  const sourceX = source.x + nodeWidth / 2;
  const targetX = target.x - nodeWidth / 2;
  const controlOffset = Math.max(70, Math.abs(targetX - sourceX) * 0.45);
  const path = `M ${sourceX} ${source.y} C ${sourceX + controlOffset} ${source.y}, ${targetX - controlOffset} ${target.y}, ${targetX} ${target.y}`;
  const strokeWidth = 5 + (link.value / maxLinkValue) * 18;
  const strokeOpacity = isHovered ? 0.54 : isDimmed ? 0.16 : 0.34;

  return (
    <path
      aria-label={`${analyticsStageLabels[link.source]} 到 ${analyticsStageLabels[link.target]}：${link.value} 个岗位`}
      d={path}
      role="img"
      stroke={getLinkStroke(link.source)}
      strokeLinecap="round"
      strokeOpacity={strokeOpacity}
      strokeWidth={strokeWidth}
      tabIndex={0}
      onBlur={() => {
        onHover(null);
        onTooltipChange(null);
      }}
      onFocus={() => {
        onHover(link.id);
        onTooltipChange(getLinkTooltip(link, (source.x + target.x) / 2, (source.y + target.y) / 2));
      }}
      onMouseEnter={(event) => {
        onHover(link.id);
        onTooltipChange(getLinkTooltip(link, getSvgPointerX(event), getSvgPointerY(event)));
      }}
      onMouseMove={(event) => onTooltipChange(getLinkTooltip(link, getSvgPointerX(event), getSvgPointerY(event)))}
      onMouseLeave={() => {
        onHover(null);
        onTooltipChange(null);
      }}
    >
      <title>
        {analyticsStageLabels[link.source]} 到 {analyticsStageLabels[link.target]}：{link.value} 个岗位
      </title>
    </path>
  );
}

function getPositionedNodes(nodes: SankeyNode[], chartHeight: number): PositionedNode[] {
  const orderedNodes = [...nodes].sort(
    (a, b) => ANALYTICS_STAGE_ORDER.indexOf(a.id) - ANALYTICS_STAGE_ORDER.indexOf(b.id),
  );
  const span = Math.max(1, orderedNodes.length - 1);

  return orderedNodes.map((node, index) => ({
    ...node,
    x: chartPaddingX + nodeWidth / 2 + (index / span) * (chartWidth - chartPaddingX * 2 - nodeWidth),
    y: getStageY(node.id, chartHeight),
  }));
}

function getStageFill(stage: AnalyticsStage): string {
  return ANALYTICS_STAGE_COLORS[stage].node;
}

function getStageStroke(stage: AnalyticsStage): string {
  return ANALYTICS_STAGE_COLORS[stage].border;
}

function getLinkStroke(stage: AnalyticsStage): string {
  return ANALYTICS_STAGE_COLORS[stage].link;
}

function getStageY(stage: AnalyticsStage, chartHeight: number): number {
  const maxY = chartHeight - chartPaddingY - nodeHeight / 2;
  const minY = chartPaddingY + nodeHeight / 2;
  const track = maxY - minY;
  const ratios: Record<AnalyticsStage, number> = {
    application: 0.48,
    assessment: 0.2,
    interview_round_1: 0.46,
    interview_round_2: 0.28,
    interview_round_3_plus: 0.14,
    final_interview: 0.34,
    hr_interview: 0.62,
    offer: 0.18,
    rejected: 0.82,
    withdrawn: 0.94,
    other_interview: 0.66,
  };

  return minY + track * ratios[stage];
}

function getChartHeight(nodes: SankeyNode[]): number {
  return nodes.length > 7 ? 430 : 380;
}

function getNodeTooltip(node: SankeyNode, x: number, y: number): SankeyTooltipState {
  return {
    jobs: node.jobs,
    kind: 'node',
    subtitle: `共 ${node.value} 个岗位`,
    title: node.label,
    x,
    y,
  };
}

function getLinkTooltip(link: SankeyLink, x: number, y: number): SankeyTooltipState {
  return {
    jobs: link.jobs,
    kind: 'link',
    subtitle: `共 ${link.value} 个岗位`,
    title: `${analyticsStageLabels[link.source]} → ${analyticsStageLabels[link.target]}`,
    x,
    y,
  };
}

function SankeyTooltip({ tooltip }: { tooltip: SankeyTooltipState }) {
  const visibleJobs = tooltip.jobs.slice(0, maxTooltipJobs);
  const hiddenCount = Math.max(0, tooltip.jobs.length - visibleJobs.length);
  const left = Math.min(Math.max(tooltip.x + 16, 12), chartWidth - 286);
  const top = Math.max(tooltip.y - 18, 12);

  return (
    <div
      className="pointer-events-none absolute z-10 w-64 rounded-md border border-slate-200 bg-white p-3 text-sm shadow-lg"
      style={{ left, top }}
    >
      <p className="font-semibold text-slate-950">{tooltip.title}</p>
      <p className="mt-1 text-xs text-slate-500">{tooltip.subtitle}</p>
      {visibleJobs.length > 0 ? (
        <ul className="mt-2 space-y-1.5 text-xs leading-5 text-slate-700">
          {visibleJobs.map((job) => (
            <li key={job.jobId} className="line-clamp-2">
              <span className="font-medium text-slate-800">{job.company}</span>
              <span className="text-slate-400"> · </span>
              <span>{job.jobTitle}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-500">暂无岗位明细</p>
      )}
      {hiddenCount > 0 ? <p className="mt-2 text-xs text-slate-500">另有 {hiddenCount} 个岗位</p> : null}
    </div>
  );
}

function getSvgPointerX(event: MouseEvent<SVGElement>): number {
  const rect = event.currentTarget.ownerSVGElement?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
  return ((event.clientX - rect.left) / rect.width) * chartWidth;
}

function getSvgPointerY(event: MouseEvent<SVGElement>): number {
  const svg = event.currentTarget.ownerSVGElement;
  const rect = svg?.getBoundingClientRect() ?? event.currentTarget.getBoundingClientRect();
  const viewBoxHeight = Number(svg?.viewBox.baseVal.height || getChartHeight([]));
  return ((event.clientY - rect.top) / rect.height) * viewBoxHeight;
}

function buildAccessibleSummary(data: SankeyData): string {
  const interviewNode = data.nodes.find((node) => node.id === 'interview_round_1');

  if (!interviewNode) {
    return data.nodes.map((node) => `${node.label}共有 ${node.value} 个岗位`).join('；');
  }

  const outgoing = data.links
    .filter((link) => link.source === 'interview_round_1')
    .map((link) => `${link.value} 个进入${analyticsStageLabels[link.target]}`)
    .join('，');

  return outgoing ? `一面共有 ${interviewNode.value} 个岗位；其中 ${outgoing}。` : `一面共有 ${interviewNode.value} 个岗位。`;
}
