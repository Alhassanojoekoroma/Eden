import styles from "./progress-flower.module.css";

type FlowerTopic = { id: string; title: string; completed: number; total: number; href: string };

// The outline follows the supplied flower SVG. Only its geometry is reused.
const petal = "M-24-23C-35-48-78-86-55-119C-34-151 34-151 55-119C78-86 35-48 24-23Q0-5-24-23Z";

const gardenColours = [
  ["#714cbb", "#ad8cde", "#efe3fc"], ["#186d76", "#64aaac", "#d9f0ea"],
  ["#a05b20", "#e7ad52", "#fff0c9"], ["#a34f74", "#d791ae", "#fbe1ec"],
  ["#3a64a4", "#84a5dd", "#e1ebfb"],
];

export function ProgressFlower({ subject, topics, garden = false }: {
  subject: { code: string; name: string };
  topics: FlowerTopic[];
  garden?: boolean;
}) {
  const total = topics.reduce((sum, t) => sum + t.total, 0);
  const finished = topics.reduce((sum, t) => sum + t.completed, 0);
  const percent = total ? Math.round(100 * finished / total) : 0;
  const id = "flower-" + encodeURIComponent(subject.code.replaceAll(" ", "-"));
  const repeats = garden && topics.length <= 2 ? (topics.length === 1 ? 5 : 3) : 1;
  const petals = topics.length * repeats;
  const width = Math.min(1.18, 6 / Math.max(1, petals));
  const colourIndex = Array.from(subject.code).reduce((sum, c) => sum + c.charCodeAt(0), 0) % gardenColours.length;
  const [deep, mid, pale] = garden ? gardenColours[colourIndex] : ["#7650cf", "#ad92ec", "#e6dbfb"];
  return (
    <figure className={styles.flower}>
      <svg viewBox={garden ? "-152 -152 304 372" : "-152 -152 304 304"} role="group" aria-label={`${subject.name} · ${percent}% complete`}>
        <defs>
          <radialGradient id={id}><stop stopColor="#a78bfa" /><stop offset="1" stopColor="#6841c7" /></radialGradient>
          <linearGradient id={id + "-petal"} x1="0" y1="1" x2="0" y2="0">
            <stop stopColor={deep} />
            <stop offset=".68" stopColor={mid} />
            <stop offset="1" stopColor={pale} />
          </linearGradient>
        </defs>
        {garden && <g aria-hidden="true">
          <path d="M0 0 Q-4 104 0 205" fill="none" stroke="#62886a" strokeWidth="7" strokeLinecap="round" />
          <path d="M0 176 Q-46 174 -51 139 Q-15 136 0 176Z" fill="#8bb287" />
          <path d="M0 159 Q7 128 45 122 Q43 151 0 159Z" fill="#638e69" />
          <ellipse cy="209" rx="35" ry="4" fill="#679570" opacity=".16" />
        </g>}
        {topics.map((topic, index) => {
          const fraction = topic.completed / topic.total;
          const label = `${topic.title} · ${topic.completed} of ${topic.total} complete`;
          return (
            <a key={topic.id} href={topic.href} aria-label={label}>
              <title>{label}</title>
              {Array.from({ length: repeats }, (_, i) => <path key={i} d={petal}
                transform={`rotate(${360 * (index + i * topics.length) / petals}) scale(${width} 1)`}
                fill={`url(#${id}-petal)`} fillOpacity={0.45 + fraction * 0.55} stroke="white" strokeWidth="3" />)}
            </a>
          );
        })}
        <circle r="46" fill={`url(#${id})`} stroke="white" strokeWidth="4" />
        <text y="2" textAnchor="middle" dominantBaseline="middle" fill="white" fontSize="27" fontWeight="650">{percent}%</text>
      </svg>
      <figcaption>
        <details>
          <summary aria-label={subject.name + " topic progress"}>{subject.name}</summary>
          <ul>
            {topics.map(t => (
              <li key={t.id}>
                <a href={t.href}>
                  {t.title} <small>{t.completed}/{t.total}</small>
                </a>
              </li>
            ))}
          </ul>
        </details>
      </figcaption>
    </figure>
  );
}
