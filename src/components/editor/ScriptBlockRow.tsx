import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Package,
  Trash2,
  User,
  Users,
} from 'lucide-react';
import { useActiveProject, useCineCoreStore } from '../../store/useCineCoreStore';
import { EntityKind, ScriptBlock, ScriptElementType } from '../../types/cinecore';
import {
  ELEMENT_CYCLE_ORDER,
  ELEMENT_META,
  INT_EXT_OPTIONS,
  nextElementOnEnter,
  normalizeCharacterName,
  parseSlugline,
  TIME_OF_DAY_OPTIONS,
} from '../../utils/screenplay';

interface Suggestion {
  key: string;
  label: string;
  tag: string;
  kind: EntityKind | 'element' | 'slug_part' | 'create_char' | 'create_prop' | 'create_loc';
  id?: string;
  insertText?: string;
  elementType?: ScriptElementType;
}

const SLUG_START_RE = /^(INT\.\/EXT\.|INT\/EXT\.?|I\/E\.|INT\.|EXT\.)\s/i;
const TRANSITION_AUTO_RE = /^(FADE OUT\.|FADE TO BLACK\.|SMASH CUT TO:|MATCH CUT TO:|JUMP CUT TO:|DISSOLVE TO:|CUT TO:)$/i;

/** Measures blinking caret coordinates inside a textarea using a synchronized offscreen mirror div */
function getTextareaCaretCoords(el: HTMLTextAreaElement, position: number): { top: number; left: number; lineHeight: number } {
  const style = window.getComputedStyle(el);
  const mirror = document.createElement('div');
  const props = [
    'boxSizing',
    'width',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderRightWidth',
    'borderBottomWidth',
    'borderLeftWidth',
    'fontStyle',
    'fontVariant',
    'fontWeight',
    'fontStretch',
    'fontSize',
    'lineHeight',
    'fontFamily',
    'textAlign',
    'textTransform',
    'textIndent',
    'letterSpacing',
    'wordSpacing',
    'tabSize',
  ] as const;

  mirror.style.position = 'fixed';
  mirror.style.top = '-9999px';
  mirror.style.left = '-9999px';
  mirror.style.visibility = 'hidden';
  mirror.style.whiteSpace = 'pre-wrap';
  mirror.style.wordWrap = 'break-word';
  mirror.style.overflow = 'hidden';
  for (const p of props) {
    mirror.style[p] = style[p];
  }

  const textBefore = el.value.slice(0, position);
  mirror.textContent = textBefore;
  const span = document.createElement('span');
  span.textContent = el.value.slice(position, position + 1) || '.';
  mirror.appendChild(span);

  document.body.appendChild(mirror);
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4 || 20;
  const coords = {
    top: span.offsetTop - el.scrollTop,
    left: span.offsetLeft - el.scrollLeft,
    lineHeight,
  };
  document.body.removeChild(mirror);
  return coords;
}

const BLOCK_STYLES: Record<ScriptElementType, string> = {
  scene_heading: 'font-bold uppercase tracking-[0.025em] mt-6 mb-2 text-[var(--ink-primary)] leading-[1.35]',
  action: 'mb-2.5 text-[var(--ink-primary)] leading-[1.45]',
  character: 'uppercase font-bold mt-4 mb-0 pl-[36%] pr-[10%] text-[var(--ink-primary)] leading-[1.28]',
  parenthetical: 'mb-0 pl-[27%] pr-[22%] italic text-[var(--ink-secondary)] leading-[1.28]',
  dialogue: 'mb-2.5 pl-[17%] pr-[17%] text-[var(--ink-primary)] leading-[1.34]',
  transition: 'uppercase font-bold text-right mt-4 mb-3 text-[var(--ink-primary)] leading-[1.35]',
  shot: 'uppercase font-bold mt-3 mb-2 text-[var(--accent-teal)] leading-[1.35]',
  note: 'no-print my-2 px-3 py-2 rounded-lg border border-dashed border-[var(--accent-amber)]/60 bg-[var(--accent-amber-soft)] text-[12.5px] font-sans text-[var(--ink-secondary)] italic',
};

const REV_COLORS: Record<NonNullable<ScriptBlock['revisionColor']>, string> = {
  white: 'transparent',
  blue: '#3b82f6',
  pink: '#ec4899',
  yellow: '#eab308',
  green: '#22c55e',
  golden: '#f59e0b',
};

export function ScriptBlockRow({
  sceneId,
  block,
  isFocused,
  showElementBadges,
  showAutoContd = false,
  searchMatch = false,
  isActiveSearchMatch = false,
  onFocus,
  onAdvanceFocus,
  onOpenDictation,
  onRunScan,
}: {
  sceneId: string;
  block: ScriptBlock;
  isFocused: boolean;
  showElementBadges: boolean;
  showAutoContd?: boolean;
  searchMatch?: boolean;
  isActiveSearchMatch?: boolean;
  onFocus: () => void;
  onAdvanceFocus: (dir: 'prev' | 'next', targetId?: string) => void;
  onOpenDictation: () => void;
  onRunScan: () => void;
}) {
  const project = useActiveProject();
  const {
    updateBlock,
    updateScene,
    addBlock,
    deleteBlock,
    linkEntityToBlock,
    addCharacter,
    addProp,
    addLocation,
    navigateToEntity,
  } = useCineCoreStore();

  const syncSluglineToScene = (text: string) => {
    if (block.type !== 'scene_heading' || !text.trim()) return;
    const parsed = parseSlugline(text);
    const matchedLoc = project.locations.find(
      (l) =>
        l.scriptName.toUpperCase() === parsed.locationText ||
        parsed.locationText.startsWith(l.scriptName.toUpperCase())
    );
    updateScene(
      sceneId,
      {
        intExt: parsed.intExt,
        timeOfDay: parsed.timeOfDay,
        locationId: matchedLoc ? matchedLoc.id : project.scenes.find((s) => s.id === sceneId)?.locationId ?? null,
        subLocation: parsed.locationText || undefined,
      },
      false
    );
  };

  const applyCharacterExtension = (ext: 'V.O.' | 'O.S.' | "CONT'D") => {
    const base = normalizeCharacterName(block.text) || 'CHARACTER';
    const next = block.text.toUpperCase().includes(`(${ext})`) ? base : `${base} (${ext})`;
    updateBlock(sceneId, block.id, { text: next });
    textareaRef.current?.focus();
  };

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTrigger, setMenuTrigger] = useState<'@' | '#' | '/' | 'char' | 'slug' | null>(null);
  const [menuQuery, setMenuQuery] = useState('');
  const [menuIndex, setMenuIndex] = useState(0);
  const [caretPos, setCaretPos] = useState<{ top: number; left: number; lineHeight: number }>({
    top: 24,
    left: 0,
    lineHeight: 20,
  });

  const updateCaret = (el: HTMLTextAreaElement, pos: number) => {
    const raw = getTextareaCaretCoords(el, pos);
    const parentWidth = el.clientWidth || 480;
    const popoverWidth = 248;
    const clampedLeft = Math.max(0, Math.min(raw.left, Math.max(0, parentWidth - popoverWidth)));
    setCaretPos({ top: raw.top, left: clampedLeft, lineHeight: raw.lineHeight });
  };

  // Auto-resize textarea height to content smoothly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 24)}px`;
  }, [block.text, block.type]);

  useEffect(() => {
    if (isFocused && textareaRef.current && document.activeElement !== textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [isFocused]);

  const detectTrigger = (value: string, cursorPos: number) => {
    const before = value.slice(0, cursorPos);

    // 1. Slash command at start
    if (before.startsWith('/')) {
      setMenuTrigger('/');
      setMenuQuery(before.slice(1).toLowerCase());
      setMenuOpen(true);
      setMenuIndex(0);
      return;
    }
    // 2. @ Mention
    const atMatch = before.match(/(?:^|\s)@([a-zA-Z0-9 _-]*)$/);
    if (atMatch) {
      setMenuTrigger('@');
      setMenuQuery(atMatch[1].toLowerCase());
      setMenuOpen(true);
      setMenuIndex(0);
      return;
    }
    // 3. # Prop/Asset tag
    const hashMatch = before.match(/(?:^|\s)#([a-zA-Z0-9 _-]*)$/);
    if (hashMatch) {
      setMenuTrigger('#');
      setMenuQuery(hashMatch[1].toLowerCase());
      setMenuOpen(true);
      setMenuIndex(0);
      return;
    }
    // 4. Smart Character autocomplete
    if (block.type === 'character' && value.trim().length > 0) {
      const clean = normalizeCharacterName(value).toLowerCase();
      const exactMatch = project.characters.some((c) => c.name.toLowerCase() === clean);
      if (!exactMatch) {
        setMenuTrigger('char');
        setMenuQuery(clean);
        setMenuOpen(true);
        setMenuIndex(0);
        return;
      }
    }
    // 5. Smart Slugline autocomplete
    if (block.type === 'scene_heading' && value.trim().length > 0) {
      setMenuTrigger('slug');
      setMenuQuery(value.toUpperCase());
      setMenuOpen(true);
      setMenuIndex(0);
      return;
    }

    setMenuOpen(false);
    setMenuTrigger(null);
  };

  const suggestions = useMemo<Suggestion[]>(() => {
    if (!menuOpen || !menuTrigger) return [];
    const list: Suggestion[] = [];
    const q = menuQuery.trim().toLowerCase();

    if (menuTrigger === '/') {
      for (const t of ELEMENT_CYCLE_ORDER) {
        const m = ELEMENT_META[t];
        if (!q || m.label.toLowerCase().includes(q) || m.short.toLowerCase().includes(q)) {
          list.push({
            key: `el_${t}`,
            label: m.label,
            tag: m.short,
            kind: 'element',
            elementType: t,
          });
        }
      }
      list.push(
        { key: 'cmd_dict', label: 'Voice Dictation', tag: 'CMD', kind: 'slug_part', insertText: '__DICTATE__' },
        { key: 'cmd_scan', label: 'Auto-Scan Scene', tag: 'CMD', kind: 'slug_part', insertText: '__SCAN__' }
      );
      return list.slice(0, 10);
    }

    if (menuTrigger === '@' || menuTrigger === 'char') {
      for (const ch of project.characters) {
        if (!q || ch.name.toLowerCase().includes(q) || ch.occupation.toLowerCase().includes(q)) {
          list.push({
            key: `ch_${ch.id}`,
            label: ch.name,
            tag: 'CHAR',
            kind: 'character',
            id: ch.id,
            insertText: ch.name,
          });
        }
      }
      if (menuTrigger === '@') {
        for (const loc of project.locations) {
          if (!q || loc.name.toLowerCase().includes(q) || loc.scriptName.toLowerCase().includes(q)) {
            list.push({
              key: `loc_${loc.id}`,
              label: loc.name,
              tag: 'LOC',
              kind: 'location',
              id: loc.id,
              insertText: loc.scriptName,
            });
          }
        }
        for (const a of project.actors) {
          if (!q || a.name.toLowerCase().includes(q)) {
            list.push({
              key: `act_${a.id}`,
              label: a.name,
              tag: 'CAST',
              kind: 'actor',
              id: a.id,
              insertText: a.name,
            });
          }
        }
      }
      if (q.length >= 2 && !project.characters.some((c) => c.name.toLowerCase() === q)) {
        list.push({
          key: 'new_char',
          label: `Create “${menuQuery.toUpperCase()}”`,
          tag: 'NEW',
          kind: 'create_char',
          insertText: menuQuery.toUpperCase(),
        });
      }
      return list.slice(0, 8);
    }

    if (menuTrigger === '#') {
      for (const pr of project.props) {
        if (!q || pr.name.toLowerCase().includes(q) || pr.category.toLowerCase().includes(q)) {
          list.push({
            key: `pr_${pr.id}`,
            label: pr.name,
            tag: 'PROP',
            kind: 'prop',
            id: pr.id,
            insertText: pr.name.toUpperCase(),
          });
        }
      }
      if (q.length >= 2 && !project.props.some((p) => p.name.toLowerCase() === q)) {
        list.push({
          key: 'new_prop',
          label: `Create “${menuQuery}”`,
          tag: 'NEW',
          kind: 'create_prop',
          insertText: menuQuery.toUpperCase(),
        });
      }
      return list.slice(0, 8);
    }

    if (menuTrigger === 'slug') {
      const upper = menuQuery.toUpperCase();
      if (!INT_EXT_OPTIONS.some((p) => upper.startsWith(p))) {
        for (const p of INT_EXT_OPTIONS) {
          if (p.startsWith(upper) || upper.length <= 2) {
            list.push({
              key: `ie_${p}`,
              label: `${p} `,
              tag: 'PREFIX',
              kind: 'slug_part',
              insertText: `${p} `,
            });
          }
        }
      } else if (!upper.includes(' - ')) {
        const locPart = upper.replace(/^(INT\.\/EXT\.|INT\/EXT\.?|I\/E\.|INT\.|EXT\.)\s*/, '').trim();
        for (const loc of project.locations) {
          if (
            !upper.includes(loc.scriptName.toUpperCase()) &&
            (loc.scriptName.toUpperCase().includes(locPart) || !locPart)
          ) {
            list.push({
              key: `sloc_${loc.id}`,
              label: loc.scriptName,
              tag: 'LOC',
              kind: 'location',
              id: loc.id,
              insertText: `${loc.scriptName} - `,
            });
          }
        }
        if (
          locPart.length >= 2 &&
          !project.locations.some((l) => l.scriptName.toUpperCase() === locPart)
        ) {
          list.push({
            key: 'new_loc',
            label: `Add “${locPart}”`,
            tag: 'NEW',
            kind: 'create_loc',
            insertText: `${locPart} - `,
          });
        }
        if (locPart.length >= 2) {
          for (const tod of TIME_OF_DAY_OPTIONS.slice(0, 4)) {
            list.push({
              key: `tod_${tod}`,
              label: ` - ${tod}`,
              tag: 'TOD',
              kind: 'slug_part',
              insertText: ` - ${tod}`,
            });
          }
        }
      } else {
        const afterDash = upper.slice(upper.lastIndexOf(' - ') + 3).trim();
        for (const tod of TIME_OF_DAY_OPTIONS) {
          if (!afterDash || (tod.startsWith(afterDash) && tod !== afterDash)) {
            list.push({
              key: `tod_${tod}`,
              label: tod,
              tag: 'TOD',
              kind: 'slug_part',
              insertText: tod,
            });
          }
        }
      }
      return list.slice(0, 6);
    }

    return [];
  }, [menuOpen, menuTrigger, menuQuery, project]);

  const applySuggestion = (sug: Suggestion) => {
    setMenuOpen(false);

    if (sug.insertText === '__DICTATE__') {
      updateBlock(sceneId, block.id, { text: '' });
      onOpenDictation();
      return;
    }
    if (sug.insertText === '__SCAN__') {
      updateBlock(sceneId, block.id, { text: '' });
      onRunScan();
      return;
    }

    if (sug.kind === 'element' && sug.elementType) {
      updateBlock(sceneId, block.id, { type: sug.elementType, text: '' });
      return;
    }

    if (sug.kind === 'create_char') {
      const name = (sug.insertText || menuQuery).toUpperCase();
      const newId = addCharacter({ name });
      if (menuTrigger === '@') {
        const replaced = block.text.replace(/@[a-zA-Z0-9 _-]*$/, name);
        updateBlock(sceneId, block.id, { text: replaced });
      } else {
        updateBlock(sceneId, block.id, { text: name, characterId: newId });
      }
      linkEntityToBlock(sceneId, block.id, { kind: 'character', id: newId });
      return;
    }

    if (sug.kind === 'create_prop') {
      const rawName = menuQuery.trim().replace(/\b\w/g, (c) => c.toUpperCase());
      const newId = addProp({ name: rawName, linkedSceneIds: [sceneId] });
      const replaced = block.text.replace(/#[a-zA-Z0-9 _-]*$/, rawName.toUpperCase());
      updateBlock(sceneId, block.id, { text: replaced });
      linkEntityToBlock(sceneId, block.id, { kind: 'prop', id: newId });
      return;
    }

    if (sug.kind === 'create_loc') {
      const parsed = parseSlugline(block.text);
      const locUpper = parsed.locationText || menuQuery.replace(/^(INT\.\/EXT\.|INT\/EXT\.?|I\/E\.|INT\.|EXT\.)\s*/i, '').trim().toUpperCase();
      const prettyName = locUpper.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
      const newLocId = addLocation({ name: prettyName, scriptName: locUpper });
      const prefixMatch = block.text.match(/^(INT\.\/EXT\.|INT\/EXT\.?|I\/E\.|INT\.|EXT\.)\s*/i);
      const prefix = prefixMatch ? prefixMatch[1].toUpperCase() + ' ' : 'INT. ';
      updateBlock(sceneId, block.id, { text: `${prefix}${locUpper} - ` });
      updateScene(sceneId, { locationId: newLocId, subLocation: locUpper }, false);
      linkEntityToBlock(sceneId, block.id, { kind: 'location', id: newLocId });
      return;
    }

    if (menuTrigger === '@') {
      const replaced = block.text.replace(/@[a-zA-Z0-9 _-]*$/, sug.insertText || sug.label);
      updateBlock(sceneId, block.id, { text: replaced });
      if (sug.id && (sug.kind === 'character' || sug.kind === 'location' || sug.kind === 'actor')) {
        linkEntityToBlock(sceneId, block.id, { kind: sug.kind, id: sug.id });
      }
      return;
    }

    if (menuTrigger === '#') {
      const replaced = block.text.replace(/#[a-zA-Z0-9 _-]*$/, sug.insertText || sug.label.toUpperCase());
      updateBlock(sceneId, block.id, { text: replaced });
      if (sug.id) linkEntityToBlock(sceneId, block.id, { kind: 'prop', id: sug.id });
      return;
    }

    if (menuTrigger === 'char') {
      updateBlock(sceneId, block.id, { text: (sug.insertText || sug.label).toUpperCase(), characterId: sug.id });
      if (sug.id) linkEntityToBlock(sceneId, block.id, { kind: 'character', id: sug.id });
      return;
    }

    if (menuTrigger === 'slug') {
      let next = block.text;
      if (sug.kind === 'location' && sug.id) {
        const prefixMatch = block.text.match(/^(INT\.\/EXT\.|I\/E\.|INT\.|EXT\.)\s*/i);
        const prefix = prefixMatch ? prefixMatch[1].toUpperCase() + ' ' : 'INT. ';
        next = `${prefix}${sug.insertText}`;
        linkEntityToBlock(sceneId, block.id, { kind: 'location', id: sug.id });
      } else if (block.text.includes(' - ')) {
        next = block.text.slice(0, block.text.lastIndexOf(' - ') + 3) + (sug.insertText || sug.label);
      } else if (INT_EXT_OPTIONS.some((p) => (sug.insertText || '').startsWith(p))) {
        next = sug.insertText || sug.label;
      } else {
        next = block.text.replace(/\s*$/, '') + (sug.insertText || sug.label);
      }
      updateBlock(sceneId, block.id, { text: next });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (menuOpen && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMenuIndex((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMenuIndex((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        applySuggestion(suggestions[menuIndex]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        return;
      }
    }

    // Direct shortcuts Ctrl+1..8 for element type
    if ((e.ctrlKey || e.metaKey) && e.key >= '1' && e.key <= '8') {
      e.preventDefault();
      const idx = parseInt(e.key, 10) - 1;
      const nextType = ELEMENT_CYCLE_ORDER[idx];
      if (nextType) updateBlock(sceneId, block.id, { type: nextType });
      return;
    }

    // Tab cycles screenplay element type
    if (e.key === 'Tab') {
      e.preventDefault();
      const curIdx = ELEMENT_CYCLE_ORDER.indexOf(block.type);
      const nextIdx = e.shiftKey
        ? (curIdx - 1 + ELEMENT_CYCLE_ORDER.length) % ELEMENT_CYCLE_ORDER.length
        : (curIdx + 1) % ELEMENT_CYCLE_ORDER.length;
      updateBlock(sceneId, block.id, { type: ELEMENT_CYCLE_ORDER[nextIdx] });
      return;
    }

    // Enter smartly creates the next screenplay element (Shift+Enter inserts newline inside block)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (block.type === 'scene_heading') {
        syncSluglineToScene(block.text);
      }
      // On empty dialogue/character/parenthetical, cleanly drop back to action (Final Draft behavior)
      if (!block.text.trim() && (block.type === 'character' || block.type === 'dialogue' || block.type === 'parenthetical')) {
        updateBlock(sceneId, block.id, { type: 'action' });
        return;
      }
      const nextType = nextElementOnEnter(block.type);
      const newId = addBlock(sceneId, nextType, '', block.id);
      onAdvanceFocus('next', newId);
      return;
    }

    // Backspace on empty block removes it
    if (e.key === 'Backspace' && block.text === '') {
      e.preventDefault();
      onAdvanceFocus('prev');
      deleteBlock(sceneId, block.id);
      return;
    }

    if (e.key === 'ArrowUp' && e.currentTarget.selectionStart === 0) {
      onAdvanceFocus('prev');
    } else if (e.key === 'ArrowDown' && e.currentTarget.selectionEnd === block.text.length) {
      onAdvanceFocus('next');
    }
  };

  // Resolve chips for linked entities attached to this block
  const linkedChips = useMemo(() => {
    return block.linkedEntities
      .map((ref) => {
        if (ref.kind === 'character') {
          const c = project.characters.find((x) => x.id === ref.id);
          return c ? { ref, label: c.name, color: c.color } : null;
        }
        if (ref.kind === 'prop') {
          const p = project.props.find((x) => x.id === ref.id);
          return p ? { ref, label: p.name, color: '#6b4e96' } : null;
        }
        if (ref.kind === 'location') {
          const l = project.locations.find((x) => x.id === ref.id);
          return l ? { ref, label: l.name, color: l.color } : null;
        }
        if (ref.kind === 'actor') {
          const a = project.actors.find((x) => x.id === ref.id);
          return a ? { ref, label: a.name, color: a.color } : null;
        }
        return null;
      })
      .filter(Boolean) as Array<{ ref: ScriptBlock['linkedEntities'][number]; label: string; color: string }>;
  }, [block.linkedEntities, project]);

  const revColor = block.revisionColor ? REV_COLORS[block.revisionColor] : 'transparent';

  return (
    <div
      data-block-id={block.id}
      className={`group relative transition-colors rounded-md ${
        isActiveSearchMatch
          ? 'ring-2 ring-[var(--accent-amber)] bg-[var(--accent-amber-soft)]/70'
          : searchMatch
          ? 'bg-[var(--accent-amber-soft)]/35'
          : isFocused
          ? 'bg-[var(--accent-primary-soft)]/35'
          : 'hover:bg-[var(--bg-subtle)]/35'
      }`}
      style={
        revColor !== 'transparent'
          ? { boxShadow: `inset 3px 0 0 ${revColor}` }
          : undefined
      }
    >
      {/* Left Element Type Indicator */}
      {showElementBadges && (
        <div className="no-print hidden md:flex items-center gap-1 absolute -left-16 top-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <select
            value={block.type}
            onChange={(e) => updateBlock(sceneId, block.id, { type: e.target.value as ScriptElementType })}
            className="font-mono-ui text-[9px] font-semibold uppercase tracking-wider px-1 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--ink-muted)] border border-[var(--border-subtle)] cursor-pointer focus:outline-none"
            title="Element type (or press Tab)"
          >
            {ELEMENT_CYCLE_ORDER.map((t) => (
              <option key={t} value={t}>
                {ELEMENT_META[t].short}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Right quick delete */}
      <button
        onClick={() => deleteBlock(sceneId, block.id)}
        className="no-print hidden md:flex absolute -right-8 top-1 p-1 rounded opacity-0 group-hover:opacity-70 hover:!opacity-100 text-[var(--ink-muted)] hover:text-red-500 cursor-pointer"
        title="Delete block"
      >
        <Trash2 className="w-3 h-3" />
      </button>

      {/* Main Editable Block */}
      <div className={`${BLOCK_STYLES[block.type]} relative`}>
        <textarea
          ref={textareaRef}
          rows={1}
          value={block.text}
          aria-label={`${ELEMENT_META[block.type].label} block`}
          onFocus={onFocus}
          onBlur={() => {
            if (block.type === 'scene_heading') syncSluglineToScene(block.text);
          }}
          onClick={(e) => {
            if (menuOpen) updateCaret(e.currentTarget, e.currentTarget.selectionStart ?? 0);
          }}
          onKeyUp={(e) => {
            if (menuOpen && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End')) {
              updateCaret(e.currentTarget, e.currentTarget.selectionStart ?? 0);
            }
          }}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            const val = e.target.value;
            const cursor = e.target.selectionStart ?? val.length;
            // Auto-switch to parenthetical when typing "(" in an empty dialogue or character block
            if (val === '(' && (block.type === 'dialogue' || block.type === 'character')) {
              updateBlock(sceneId, block.id, { type: 'parenthetical', text: '()' });
              requestAnimationFrame(() => {
                textareaRef.current?.setSelectionRange(1, 1);
              });
              return;
            }
            // Auto-format INT. / EXT. / I/E. inside an action block into a scene heading
            if (block.type === 'action' && SLUG_START_RE.test(val)) {
              const upper = val.toUpperCase();
              updateBlock(sceneId, block.id, { type: 'scene_heading', text: upper });
              setMenuTrigger('slug');
              setMenuQuery(upper);
              setMenuOpen(true);
              setMenuIndex(0);
              requestAnimationFrame(() => {
                if (textareaRef.current) {
                  textareaRef.current.setSelectionRange(cursor, cursor);
                  updateCaret(textareaRef.current, cursor);
                }
              });
              return;
            }
            // Auto-format classic transitions typed on an action line
            if (block.type === 'action' && TRANSITION_AUTO_RE.test(val.trim())) {
              updateBlock(sceneId, block.id, { type: 'transition', text: val.trim().toUpperCase() });
              setMenuOpen(false);
              return;
            }
            const patch: Partial<ScriptBlock> = { text: val };
            if (block.type === 'character') {
              const norm = normalizeCharacterName(val);
              const matched = project.characters.find((c) => c.name.toUpperCase() === norm);
              patch.characterId = matched?.id;
            }
            updateBlock(sceneId, block.id, patch);
            detectTrigger(val, cursor);
            updateCaret(e.target, cursor);
          }}
          placeholder={ELEMENT_META[block.type].hint}
          className={`w-full bg-transparent resize-none overflow-hidden focus:outline-none placeholder:opacity-35 ${
            block.type === 'scene_heading' || block.type === 'character' || block.type === 'transition' || block.type === 'shot'
              ? 'uppercase'
              : ''
          } ${block.type === 'transition' ? 'text-right' : ''}`}
          spellCheck
        />
        {showAutoContd && block.type === 'character' && block.text.trim() && (
          <span
            className="no-print font-sans text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)] ml-1 select-none"
            title="Auto-detected continuation — speaker has not changed since previous dialogue"
          >
            (CONT&apos;D)
          </span>
        )}
        {/* Quiet Caret-Tracking Autocomplete Popover (no distracting icons or stars) */}
        {menuOpen && suggestions.length > 0 && (
          <div
            className="no-print absolute z-30 w-60 rounded-lg border border-[var(--border-strong)] py-1 px-1 font-sans shadow-lg"
            style={{
              background: 'var(--bg-surface-solid)',
              top: `${caretPos.top + caretPos.lineHeight + 4}px`,
              left: `${caretPos.left}px`,
            }}
          >
            {suggestions.map((sug, i) => (
              <button
                key={sug.key}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applySuggestion(sug);
                }}
                onMouseEnter={() => setMenuIndex(i)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-left text-[11.5px] cursor-pointer transition-colors ${
                  i === menuIndex
                    ? 'bg-[var(--accent-primary-soft)] text-[var(--ink-primary)] font-semibold'
                    : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <span className="truncate">{sug.label}</span>
                <span className="font-mono-ui text-[9px] uppercase tracking-wider text-[var(--ink-muted)] shrink-0">
                  {sug.tag}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick Character Extension & Revision Controls when focused */}
      {isFocused && block.type === 'character' && (
        <div className="no-print flex flex-wrap items-center gap-1 pl-[36%] pb-1 font-sans">
          {(['V.O.', 'O.S.', "CONT'D"] as const).map((ext) => {
            const active = block.text.toUpperCase().includes(`(${ext})`);
            return (
              <button
                key={ext}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyCharacterExtension(ext);
                }}
                className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono-ui font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-white border-transparent'
                    : 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] border-[var(--border-subtle)] hover:text-[var(--ink-primary)]'
                }`}
              >
                ({ext})
              </button>
            );
          })}
          <span className="h-3 w-px bg-[var(--border-subtle)] mx-0.5" />
          {(['white', 'blue', 'pink', 'yellow', 'green', 'golden'] as const).map((rc) => (
            <button
              key={rc}
              type="button"
              title={`Revision mark: ${rc}`}
              aria-label={`Mark block revision ${rc}`}
              onMouseDown={(e) => {
                e.preventDefault();
                updateBlock(sceneId, block.id, {
                  revisionColor: block.revisionColor === rc ? undefined : rc,
                });
              }}
              className={`w-3 h-3 rounded-full border cursor-pointer ${
                block.revisionColor === rc ? 'ring-2 ring-[var(--ink-primary)] scale-110' : 'border-[var(--border-strong)]'
              }`}
              style={{ backgroundColor: rc === 'white' ? 'var(--bg-subtle)' : REV_COLORS[rc] }}
            />
          ))}
        </div>
      )}

      {/* Inline Linked Entity Chips */}
      {linkedChips.length > 0 && (
        <div
          className={`no-print flex flex-wrap gap-1 -mt-1.5 mb-2 ${
            block.type === 'dialogue' ? 'pl-[18%]' : block.type === 'character' ? 'pl-[34%]' : ''
          }`}
        >
          {linkedChips.map((chip) => (
            <button
              key={`${chip.ref.kind}_${chip.ref.id}`}
              onClick={() => navigateToEntity(chip.ref.kind, chip.ref.id)}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full font-sans text-[10px] font-semibold transition-opacity hover:opacity-80 cursor-pointer"
              style={{ backgroundColor: `${chip.color}18`, color: chip.color }}
              title={`Open linked ${chip.ref.kind}: ${chip.label}`}
            >
              {chip.ref.kind === 'character' && <User className="w-2.5 h-2.5" />}
              {chip.ref.kind === 'prop' && <Package className="w-2.5 h-2.5" />}
              {chip.ref.kind === 'location' && <MapPin className="w-2.5 h-2.5" />}
              {chip.ref.kind === 'actor' && <Users className="w-2.5 h-2.5" />}
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
