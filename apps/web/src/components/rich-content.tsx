import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

export function richText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value == null) return '';
  if (typeof value === 'object') {
    const item = value as Record<string, unknown>;
    if (typeof item.markdown === 'string') return item.markdown;
    if (typeof item.text === 'string') return item.text;
    if (typeof item.content === 'string') return item.content;
    return JSON.stringify(value, null, 2);
  }
  return String(value);
}
export default function RichContent({value}:{value:unknown}) {
  const markdown=richText(value);
  return <div className="rich-content"><ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>{markdown}</ReactMarkdown></div>;
}
