import React from 'react';

/**
 * Standard Minecraft Java Edition Color Map (theme-aware via CSS custom properties
 * so § codes stay legible on both light Quartz/Smooth Stone and dark themes)
 */
const MINECRAFT_COLORS: Record<string, string> = {
  '0': 'var(--mc-0, #000000)',
  '1': 'var(--mc-1, #0000AA)',
  '2': 'var(--mc-2, #00AA00)',
  '3': 'var(--mc-3, #00AAAA)',
  '4': 'var(--mc-4, #AA0000)',
  '5': 'var(--mc-5, #AA00AA)',
  '6': 'var(--mc-6, #FFAA00)',
  '7': 'var(--mc-7, #AAAAAA)',
  '8': 'var(--mc-8, #555555)',
  '9': 'var(--mc-9, #5555FF)',
  'a': 'var(--mc-a, #55FF55)',
  'b': 'var(--mc-b, #55FFFF)',
  'c': 'var(--mc-c, #FF5555)',
  'd': 'var(--mc-d, #FF55FF)',
  'e': 'var(--mc-e, #FFFF55)',
  'f': 'var(--mc-f, #FFFFFF)',
};

interface TextSegment {
  text: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  underlined?: boolean;
  strikethrough?: boolean;
}

/**
 * Parses legacy Minecraft section symbol formatted strings (§a, §l, etc.)
 * or raw JSON text components into formatted React elements.
 */
export function parseMinecraftText(rawText: any): TextSegment[] {
  if (!rawText) return [{ text: '' }];

  // Handle JSON MOTD objects
  if (typeof rawText === 'object') {
    const segments: TextSegment[] = [];
    
    function traverse(node: any) {
      if (!node) return;
      if (typeof node === 'string') {
        segments.push(...parseLegacyString(node));
        return;
      }
      
      const currentSegment: TextSegment = {
        text: node.text || '',
        color: node.color ? (MINECRAFT_COLORS[node.color] || node.color) : undefined,
        bold: !!node.bold,
        italic: !!node.italic,
        underlined: !!node.underlined,
        strikethrough: !!node.strikethrough,
      };

      if (currentSegment.text) {
        segments.push(currentSegment);
      }

      if (Array.isArray(node.extra)) {
        node.extra.forEach(traverse);
      }
    }

    traverse(rawText);
    return segments.length > 0 ? segments : [{ text: String(rawText) }];
  }

  return parseLegacyString(String(rawText));
}

function parseLegacyString(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let currentColor: string | undefined = undefined;
  let isBold = false;
  let isItalic = false;
  let isUnderline = false;
  let isStrikethrough = false;

  let currentText = '';

  for (let i = 0; i < input.length; i++) {
    // Check for section sign (§) or ampersand (&) formatted color codes
    if ((input[i] === '§' || (input[i] === '&' && i + 1 < input.length && /[0-9a-fk-or]/i.test(input[i+1]))) && i + 1 < input.length) {
      if (currentText.length > 0) {
        segments.push({
          text: currentText,
          color: currentColor,
          bold: isBold,
          italic: isItalic,
          underlined: isUnderline,
          strikethrough: isStrikethrough,
        });
        currentText = '';
      }

      const code = input[i + 1].toLowerCase();
      i++; // Skip the code character

      if (MINECRAFT_COLORS[code]) {
        currentColor = MINECRAFT_COLORS[code];
        // Reset styles on color change per Minecraft spec
        isBold = false;
        isItalic = false;
        isUnderline = false;
        isStrikethrough = false;
      } else if (code === 'l') {
        isBold = true;
      } else if (code === 'm') {
        isStrikethrough = true;
      } else if (code === 'n') {
        isUnderline = true;
      } else if (code === 'o') {
        isItalic = true;
      } else if (code === 'r') {
        currentColor = undefined;
        isBold = false;
        isItalic = false;
        isUnderline = false;
        isStrikethrough = false;
      }
    } else {
      currentText += input[i];
    }
  }

  if (currentText.length > 0) {
    segments.push({
      text: currentText,
      color: currentColor,
      bold: isBold,
      italic: isItalic,
      underlined: isUnderline,
      strikethrough: isStrikethrough,
    });
  }

  return segments;
}

export const MinecraftFormattedText: React.FC<{
  text: any;
  className?: string;
  defaultColor?: string;
}> = ({ text, className = '', defaultColor = 'var(--th-ink-2, #e2e8f0)' }) => {
  const segments = parseMinecraftText(text);

  return (
    <span className={`inline-block ${className}`}>
      {segments.map((seg, idx) => (
        <span
          key={idx}
          style={{
            color: seg.color || defaultColor,
            fontWeight: seg.bold ? 700 : undefined,
            fontStyle: seg.italic ? 'italic' : undefined,
            textDecoration: [
              seg.underlined ? 'underline' : '',
              seg.strikethrough ? 'line-through' : '',
            ].filter(Boolean).join(' ') || undefined,
          }}
        >
          {seg.text}
        </span>
      ))}
    </span>
  );
};
