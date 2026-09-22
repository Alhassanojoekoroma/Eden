import type { ReactNode } from 'react';

/**
 * Markdown-lite renderer for AI output.
 *
 * Deliberately renders to React elements rather than HTML. Model output is
 * untrusted text: `dangerouslySetInnerHTML` here would turn a prompt-injection
 * into stored XSS, and a full markdown library would add a parser (and a
 * bundle) whose escaping behaviour we would then have to audit. This handles the
 * small subset the prompts ask for — headings, lists, bold, inline code — and
 * anything else renders as plain text, which is the safe failure mode.
 */

interface Block {
  type: 'heading2' | 'heading3' | 'paragraph' | 'ul' | 'ol';
  lines: string[];
}

function parseBlocks(markdown: string): Block[] {
  const blocks: Block[] = [];
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');

  let current: Block | null = null;

  const push = () => {
    if (current && current.lines.length > 0) blocks.push(current);
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (line.trim() === '') {
      push();
      continue;
    }

    const heading3 = /^###\s+(.*)$/.exec(line);
    if (heading3?.[1]) {
      push();
      blocks.push({ type: 'heading3', lines: [heading3[1]] });
      continue;
    }

    const heading2 = /^##\s+(.*)$/.exec(line);
    if (heading2?.[1]) {
      push();
      blocks.push({ type: 'heading2', lines: [heading2[1]] });
      continue;
    }

    // A single leading '#' is treated as a section heading too.
    const heading1 = /^#\s+(.*)$/.exec(line);
    if (heading1?.[1]) {
      push();
      blocks.push({ type: 'heading2', lines: [heading1[1]] });
      continue;
    }

    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (bullet?.[1]) {
      if (current?.type !== 'ul') {
        push();
        current = { type: 'ul', lines: [] };
      }
      current.lines.push(bullet[1]);
      continue;
    }

    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ordered?.[1]) {
      if (current?.type !== 'ol') {
        push();
        current = { type: 'ol', lines: [] };
      }
      current.lines.push(ordered[1]);
      continue;
    }

    if (current?.type !== 'paragraph') {
      push();
      current = { type: 'paragraph', lines: [] };
    }
    current.lines.push(line.trim());
  }

  push();
  return blocks;
}

/** Renders **bold**, *italic* and `code` as elements. Nothing is parsed as HTML. */
function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|_[^_]+_)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${index}`;
    index += 1;

    if (token.startsWith('**')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>);
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

export function StudyProse({ markdown, className }: { markdown: string; className?: string }) {
  const blocks = parseBlocks(markdown);

  return (
    <div className={`prose-study text-body ${className ?? ''}`}>
      {blocks.map((block, index) => {
        const key = `block-${index}`;

        switch (block.type) {
          case 'heading2':
            return <h2 key={key}>{renderInline(block.lines[0] ?? '', key)}</h2>;
          case 'heading3':
            return <h3 key={key}>{renderInline(block.lines[0] ?? '', key)}</h3>;
          case 'ul':
            return (
              <ul key={key}>
                {block.lines.map((line, lineIndex) => (
                  <li key={`${key}-${lineIndex}`}>{renderInline(line, `${key}-${lineIndex}`)}</li>
                ))}
              </ul>
            );
          case 'ol':
            return (
              <ol key={key}>
                {block.lines.map((line, lineIndex) => (
                  <li key={`${key}-${lineIndex}`}>{renderInline(line, `${key}-${lineIndex}`)}</li>
                ))}
              </ol>
            );
          case 'paragraph':
          default:
            return <p key={key}>{renderInline(block.lines.join(' '), key)}</p>;
        }
      })}
    </div>
  );
}
