import { useId } from "react";
import {
  GitBranch,
  Network,
  Search,
  Terminal,
  ChartColumn,
  MessageSquare,
  Map,
  PanelsTopLeft,
  BookOpen,
  Workflow,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import type { OpeningRecord } from "@/lib/types";
import { getSkillDisplayName } from "@/lib/taxonomy";

const themes = [
  [/citation|scholarmatch/i, Network, "Citation network", "#85b4ff", "graph"],
  [/github|benchmark/i, GitBranch, "Repository activity", "#8ae4ac", "chart"],
  [/bookmark/i, Search, "Semantic search", "#8cbaff", "search"],
  [
    /chatbot|translator|lecture/i,
    MessageSquare,
    "Conversation",
    "#8ddad2",
    "chat",
  ],
  [/transit|wayfinding/i, Map, "Campus routes", "#f8ce74", "route"],
  [
    /security|scanner|gateway/i,
    ShieldCheck,
    "Security review",
    "#8bdfbb",
    "code",
  ],
  [
    /design system|task hub|tracker/i,
    PanelsTopLeft,
    "Interface components",
    "#b5a5ff",
    "ui",
  ],
  [/drone|pcb|detection/i, ScanLine, "Object detection", "#f8b473", "scan"],
  [
    /rust|kubernetes|collector|code review/i,
    Terminal,
    "Developer console",
    "#8ae4ac",
    "code",
  ],
  [
    /team|fairness|analytics|forecaster/i,
    ChartColumn,
    "Analysis",
    "#9bacff",
    "chart",
  ],
  [/study|quiz|paper/i, BookOpen, "Research notes", "#f7bc89", "notes"],
  [/./, Workflow, "Project brief", "#8fc1ff", "notes"],
] as const;

function Graph() {
  const clusters = [
    [144, 142, "#78b2ff", "Retrieval"],
    [307, 191, "#ff855b", "Language models"],
    [495, 133, "#63d3be", "Embeddings"],
    [464, 252, "#c4a2ff", "Evaluation"],
    [154, 252, "#f7c871", "Datasets"],
  ] as const;
  return (
    <>
      {clusters.map(([x, y, c], i) => (
        <g key={i}>
          {clusters.slice(i + 1).map(([a, b], j) => (
            <path
              key={j}
              d={`M${x} ${y} Q${(x + a) / 2} ${(y + b) / 2 - 32} ${a} ${b}`}
              fill="none"
              stroke="#abbfd8"
              opacity=".48"
            />
          ))}
          {Array.from({ length: 29 }, (_, k) => {
            const t = k * 2.4 + i;
            const r = Math.sqrt((k + 2) / 31) * (i === 1 ? 96 : 86);
            const a = Math.round(x + Math.sin(t) * r * 1.2),
              b = Math.round(y + Math.cos(t) * r * 0.79);
            return (
              <g key={k}>
                <path
                  d={`M${x} ${y} L${a} ${b} L${Math.round(x + Math.sin(t + 1) * r * 0.68)} ${Math.round(y + Math.cos(t + 1) * r * 0.5)}`}
                  stroke={c}
                  strokeOpacity=".38"
                  strokeWidth="1"
                  fill="none"
                />
                <circle
                  cx={a}
                  cy={b}
                  r={k % 5 === 0 ? 5 : k % 3 === 0 ? 3.5 : 2.3}
                  fill={c}
                />
              </g>
            );
          })}
        </g>
      ))}
      {clusters.map(([x, y, c, text], i) => (
        <g key={text}>
          <circle
            cx={x}
            cy={y}
            r={i === 1 ? 22 : 14}
            stroke={c}
            fill={c}
            fillOpacity=".16"
          />
          <circle cx={x} cy={y} r={i === 1 ? 13 : 8} fill={c} />
          <rect
            x={x - text.length * 3.9 - 9}
            y={y + 17}
            width={text.length * 7.8 + 18}
            height="23"
            rx="4"
            fill="#101922"
            stroke="#435262"
          />
          <text
            x={x}
            y={y + 33}
            textAnchor="middle"
            fill="#eef4f9"
            fontSize="14"
          >
            {text}
          </text>
        </g>
      ))}
    </>
  );
}

export function ProjectPreview({
  role,
  small = false,
}: {
  role: OpeningRecord;
  small?: boolean;
}) {
  const pattern = useId();
  const [, Icon, label, color, mode] =
    themes.find(([pattern]) => pattern.test(role.project_title)) ??
    themes[themes.length - 1];
  const skills = role.required_skills.map(getSkillDisplayName);
  if (small)
    return (
      <svg aria-hidden="true" viewBox="0 0 160 116" className="role-preview">
        <rect width="160" height="116" fill="#192430" />
        <rect
          x="14"
          y="13"
          width="132"
          height="90"
          rx="5"
          fill="#111923"
          stroke="#45515f"
        />
        {[0, 1, 2].map((i) => (
          <circle
            key={i}
            cx={24 + i * 7}
            cy="22"
            r="2"
            fill={i ? "#758290" : color}
          />
        ))}
        <path d="M14 30H146" stroke="#334250" />
        {mode === "chat" ? (
          <>
            {[0, 1, 2].map((i) => (
              <g
                key={i}
                transform={`translate(${i === 1 ? 48 : 22} ${36 + 22 * i})`}
              >
                <circle
                  cx="7"
                  cy="8"
                  r="6"
                  fill={i === 1 ? "#85b4ff" : color}
                />
                <rect x="18" width="70" height="16" rx="6" fill="#294252" />
                <path d="M25 6h51M25 10h31" stroke={color} strokeWidth="1.5" />
              </g>
            ))}
          </>
        ) : mode === "route" ? (
          <>
            <path
              d="M20 77L140 59M32 33L66 99M89 33L122 99M18 44L136 92M49 99L79 31"
              stroke="#43576a"
              strokeWidth="4"
            />
            <path
              d="M26 87L55 56L97 74L130 41"
              stroke={color}
              strokeWidth="3"
              fill="none"
            />
            {[
              [26, 87],
              [55, 56],
              [97, 74],
              [130, 41],
            ].map(([x, y]) => (
              <circle key={x} cx={x} cy={y} r="4" fill="white" />
            ))}
          </>
        ) : mode === "ui" ? (
          <>
            {["#f5abc2", "#a598ff", "#7cb3ff", "#89ded3", "#feb786"].map(
              (c, i) => (
                <rect
                  x={24 + 23 * i}
                  y={42}
                  width="19"
                  height="22"
                  rx="3"
                  key={c}
                  fill={c}
                />
              ),
            )}
            <text x="25" y="91" fill="white" fontSize="23" fontWeight="600">
              Aa
            </text>
            <rect x="64" y="74" width="70" height="18" rx="5" fill={color} />
            <text x="82" y="86" fontSize="10">
              Button
            </text>
          </>
        ) : mode === "scan" ? (
          <>
            <path d="M23 74L60 48L82 58L118 38L139 87L42 93Z" fill="#435668" />
            <rect
              x="54"
              y="43"
              width="48"
              height="37"
              fill="none"
              stroke={color}
              strokeWidth="2"
            />
            <path
              d="M25 64H137M78 34V99"
              stroke={color}
              strokeDasharray="3 3"
            />
          </>
        ) : (
          <>
            <Icon
              x={26}
              y={46}
              width="38"
              height="38"
              color={color}
              strokeWidth={1.6}
            />
            {mode === "chart"
              ? [14, 28, 18, 36, 29, 43].map((h, i) => (
                  <rect
                    key={i}
                    x={76 + i * 9}
                    y={86 - h}
                    width="6"
                    height={h}
                    fill={color}
                    opacity={i % 2 ? 0.65 : 1}
                  />
                ))
              : [43, 52, 33, 45, 26].map((w, i) => (
                  <rect
                    key={i}
                    x={77 + (i === 2 ? 6 : 0)}
                    y={47 + i * 9}
                    width={w}
                    height={4}
                    rx={2}
                    fill={i % 3 ? "#63778a" : color}
                  />
                ))}
          </>
        )}
      </svg>
    );
  const items =
    mode === "search"
      ? [
          "Vector search with pgvector",
          "Indexing dense embeddings",
          "Semantic similarity in Python",
        ]
      : skills.slice(0, 3);
  return (
    <svg
      viewBox="0 0 640 344"
      className="product-preview"
      aria-label={label + " concept preview"}
      role="img"
      fontFamily="Arial, sans-serif"
    >
      <defs>
        <pattern
          id={pattern}
          width="17"
          height="17"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1" fill="#394451" />
        </pattern>
      </defs>
      <rect width="640" height="344" fill="#121b25" />
      <rect y="53" width="640" height="291" fill={`url(#${pattern})`} />
      <rect width="640" height="52" fill="#1e2a38" />
      <Icon x="21" y="14" width="24" height="24" color={color} />
      <text x="57" y="32" fill="white" fontSize="18" fontWeight="600">
        {label}
      </text>
      <text
        x="615"
        y="31"
        fill="#bdc8d5"
        textAnchor="end"
        fontSize="12"
        letterSpacing="1.5"
      >
        CONCEPT PREVIEW
      </text>
      {mode === "graph" ? (
        <Graph />
      ) : mode === "chart" ? (
        <>
          <text x="38" y="96" fontSize="16" fill="#f5f8fc">
            {/github/i.test(role.project_title)
              ? "Commits over the first 90 days"
              : "Comparison by group"}
          </text>
          {[130, 175, 220, 265].map((y) => (
            <path key={y} d={`M38 ${y}H604`} stroke="#374351" />
          ))}
          {[
            42, 78, 53, 66, 83, 64, 119, 92, 113, 145, 98, 95, 69, 82, 56, 91,
            56, 44, 63, 42, 57, 62, 36, 48, 76, 51, 32, 55,
          ].map((h, i) => (
            <rect
              key={i}
              x={40 + i * 20}
              y={274 - h}
              height={h}
              width="13"
              rx="2"
              fill={color}
              opacity={i % 4 === 0 ? 0.65 : 0.9}
            />
          ))}
          <path
            d="M40 211Q142 217 222 161T390 205L505 215T590 221"
            fill="none"
            stroke="#f6bd76"
            strokeWidth="3"
          />
          <text x="39" y="309" fill="#b6c4d4" fontSize="14">
            {/github/i.test(role.project_title)
              ? "Day 1                             Day 30                             Day 60                             Day 90"
              : "Sample distribution"}
          </text>
        </>
      ) : mode === "route" ? (
        <>
          {Array.from({ length: 12 }, (_, i) => (
            <path
              key={i}
              d={`M${-20 + i * 66} 53l-80 290 M0 ${i * 28 + 64}l640 75`}
              stroke="#364359"
              strokeWidth="5"
            />
          ))}
          <path
            d="M40 270L167 249L240 123L420 172L536 93L595 128"
            stroke={color}
            strokeWidth="7"
            fill="none"
          />
          {[
            [40, 270],
            [167, 249],
            [240, 123],
            [420, 172],
            [536, 93],
            [595, 128],
          ].map(([x, y]) => (
            <circle
              key={x}
              cx={x}
              cy={y}
              r="8"
              fill="white"
              stroke="#373f4c"
              strokeWidth="3"
            />
          ))}
        </>
      ) : mode === "chat" ? (
        <>
          {[
            "How can I find a study group?",
            "Which subject are you studying?",
            "Computer science",
          ].map((line, i) => (
            <g key={i}>
              <rect
                x={i === 1 ? 50 : 252}
                y={86 + i * 77}
                width="340"
                height="52"
                rx="15"
                fill={i === 1 ? "#2e4253" : color}
              />
              <text
                x={i === 1 ? 71 : 273}
                y={118 + i * 77}
                fontSize="18"
                fill={i === 1 ? "white" : "#122431"}
              >
                {line}
              </text>
            </g>
          ))}
        </>
      ) : (
        <>
          <rect
            x="32"
            y="76"
            width="576"
            height="238"
            rx="9"
            fill="#1b2735"
            stroke="#37465a"
          />
          <text
            x="57"
            y="112"
            fontSize="18"
            fill={color}
            fontFamily="monospace"
          >
            {mode === "search"
              ? "⌕  vector similarity"
              : mode === "code"
                ? "$  run checks"
                : "Project workspace"}
          </text>
          {items.map((s, i) => (
            <g key={i}>
              <path d={`M54 ${131 + 56 * i}H586`} stroke="#3a4859" />
              <Icon
                x={56}
                y={149 + 56 * i}
                width="20"
                height="20"
                color={color}
              />
              <text x="91" y={165 + 56 * i} fill="white" fontSize="17">
                {s.slice(0, 42)}
              </text>
              <text
                x="571"
                y={165 + 56 * i}
                textAnchor="end"
                fill={color}
                fontSize="16"
              >
                {mode === "search"
                  ? ["0.96", "0.89", "0.81"][i]
                  : mode === "code"
                    ? "PASS"
                    : ""}
              </text>
            </g>
          ))}
        </>
      )}
    </svg>
  );
}
