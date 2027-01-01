'use client';

import { type FormEvent, type KeyboardEvent, type Ref, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Building } from './cityModel';
import { type CommandResult, complete, runCommand } from './commands';
import styles from './Matrix.module.scss';

// The terminal at the bottom of the city: a real labelled input, with history, Tab completion and
// tappable commands. Replies print like a typewriter; screen readers get each reply whole.

export interface TerminalProps {
  city: Building[];
  reducedMotion: boolean;
  // Called for every command, so the city can fly to what it names.
  onResult: (result: CommandResult) => void;
  onExit: () => void;
  intro: string[];
  // Lets the city run a command as if typed, such as after a click on a building.
  ref?: Ref<TerminalHandle>;
}

export interface TerminalHandle {
  run: (input: string) => void;
}

interface Entry {
  id: number;
  input?: string;
  lines: string[];
}

const PROMPT = 'guest@resume:~$';
const CHARACTER_MS = 15;
const BASE_CHIPS = ['help', 'ls', 'education'];

let nextId = 0;

export default function Terminal({ city, reducedMotion, onResult, onExit, intro, ref }: TerminalProps) {
  const [entries, setEntries] = useState<Entry[]>(() => [{ id: nextId++, lines: intro }]);
  // How many characters of the last entry are on screen; Infinity once it has finished typing.
  const [shown, setShown] = useState(reducedMotion ? Infinity : 0);
  const [value, setValue] = useState('');
  // The count makes a repeated reply a change, so screen readers announce it again.
  const [announcement, setAnnouncement] = useState({ text: intro.join('\n'), count: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const [chips, setChips] = useState<string[]>(BASE_CHIPS);
  const history = useRef<string[]>([]);
  const historyIndex = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);

  const last = entries[entries.length - 1];
  const lastText = last?.lines.join('\n') ?? '';
  const typing = shown < lastText.length;

  // The typewriter: reveal the latest reply a few characters per frame.
  useEffect(() => {
    if (!typing) return;
    let frame = 0;
    let started: number | null = null;
    const step = (now: number) => {
      started ??= now;
      const count = Math.floor((now - started) / CHARACTER_MS);
      setShown((current) => (current === Infinity ? current : Math.max(current, count)));
      if (count < lastText.length) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [typing, lastText]);

  // Keep the newest line in view.
  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [entries, shown]);

  const execute = useCallback(
    (input: string) => {
      const result = runCommand(input, city);
      if (input.trim()) history.current = [...history.current, input.trim()];
      historyIndex.current = history.current.length;
      onResult(result);
      if (result.kind === 'exit') {
        onExit();
        return;
      }
      if (result.kind === 'clear') {
        setEntries([]);
        setShown(Infinity);
        setAnnouncement((current) => ({ text: 'Screen cleared.', count: current.count + 1 }));
        return;
      }
      setEntries((current) => [...current, { id: nextId++, input, lines: result.lines }]);
      setShown(reducedMotion ? Infinity : 0);
      setAnnouncement((current) => ({ text: result.lines.join('\n'), count: current.count + 1 }));
      const handles = result.focus.map((id) => city.find((building) => building.id === id)?.handle).filter((handle): handle is string => Boolean(handle));
      setChips(result.kind === 'list' || result.kind === 'year' ? handles : BASE_CHIPS);
    },
    [city, onExit, onResult, reducedMotion],
  );

  // A chip or a tower runs a command. If the reply replaced the chip that had focus, focus goes
  // back to the input; otherwise it stays put, so a tap on a phone does not raise the keyboard.
  const runAndFocus = useCallback(
    (input: string) => {
      execute(input);
      setTimeout(() => {
        const dialog = inputRef.current?.closest('[role="dialog"]');
        if (dialog && !dialog.contains(document.activeElement)) inputRef.current?.focus({ preventScroll: true });
      });
    },
    [execute],
  );

  useImperativeHandle(ref, () => ({ run: runAndFocus }), [runAndFocus]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    execute(value);
    setValue('');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Any key finishes a reply that is still typing.
    if (typing) setShown(Infinity);
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const delta = event.key === 'ArrowUp' ? -1 : 1;
      historyIndex.current = Math.min(history.current.length, Math.max(0, historyIndex.current + delta));
      setValue(history.current[historyIndex.current] ?? '');
    } else if (event.key === 'Tab' && value.trim()) {
      // With something typed, Tab completes; on an empty line it moves focus as usual.
      event.preventDefault();
      const options = complete(value, city);
      if (options.length === 1) setValue(value.replace(/\S*$/, options[0]));
      else if (options.length > 1) setChips(options);
    }
  };

  return (
    <section className={styles.terminal} aria-label="Terminal" data-terminal>
      {/* The log scrolls, so it takes focus: keyboard users can scroll back through it. */}
      <div ref={logRef} className={styles.log} role="region" aria-label="Output" tabIndex={0}>
        {entries.map((entry, index) => {
          const current = index === entries.length - 1;
          const text = entry.lines.join('\n');
          return (
            // The entry still typing is hidden from screen readers; the live region reads it whole.
            <div key={entry.id} className={styles.entry} aria-hidden={current && typing ? true : undefined}>
              {entry.input !== undefined && (
                <p className={styles.echo}>
                  <span className={styles.prompt}>{PROMPT}</span> {entry.input}
                </p>
              )}
              <pre className={styles.output}>
                {current ? text.slice(0, shown) : text}
                {current && typing && <span className={styles.cursor} aria-hidden="true" />}
              </pre>
            </div>
          );
        })}
      </div>
      <p className={styles.visually_hidden} aria-live="polite">
        {announcement.text}
        {announcement.count % 2 ? '\u00a0' : ''}
      </p>
      {chips.length > 0 && (
        <div className={styles.chips} role="group" aria-label="Suggested commands">
          {chips.map((chip) => (
            <button key={chip} type="button" onClick={() => runAndFocus(chip)}>
              {chip}
            </button>
          ))}
        </div>
      )}
      <form className={styles.prompt_line} onSubmit={submit}>
        <label htmlFor="matrix-command" className={styles.prompt}>
          {PROMPT}
          <span className={styles.visually_hidden}> Command</span>
        </label>
        <input
          ref={inputRef}
          id="matrix-command"
          className={styles.input}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          // The dialog moves focus here when the city opens.
          data-autofocus
        />
      </form>
    </section>
  );
}
