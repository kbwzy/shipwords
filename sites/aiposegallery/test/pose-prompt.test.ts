import { describe, expect, it } from 'vitest';
import { isUnsupportedMultiPersonPrompt } from '../src/site/pose-prompt.server';

describe('isUnsupportedMultiPersonPrompt', () => {
  it('allows single-person blow-a-kiss poses', () => {
    expect(isUnsupportedMultiPersonPrompt('blowing a kiss to the camera')).toBe(false);
    expect(isUnsupportedMultiPersonPrompt('one woman smiling and blow a kiss')).toBe(false);
  });

  it('blocks multi-person prompts even when blow a kiss is appended', () => {
    expect(isUnsupportedMultiPersonPrompt('couple kissing each other, blowing a kiss')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('two people hugging each other, blow a kiss')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('romantic scene with a partner blowing a kiss')).toBe(true);
  });

  it('blocks together verb forms including dance and dancing', () => {
    expect(isUnsupportedMultiPersonPrompt('dance together under warm lights')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('dancing together')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('standing together in a studio')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('sitting together on a bench')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('walking together')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('lying together')).toBe(true);
  });

  it('blocks embracing, third-person verb forms, and multi-whitespace variants', () => {
    expect(isUnsupportedMultiPersonPrompt('two figures embracing in soft light')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('dance  together under warm lights')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('two\npeople smiling')).toBe(true);
    expect(isUnsupportedMultiPersonPrompt('dances together')).toBe(true);
  });

  it('allows normal single-person poses', () => {
    expect(isUnsupportedMultiPersonPrompt('dynamic martial arts kick in studio lighting')).toBe(false);
    expect(isUnsupportedMultiPersonPrompt('sitting on a stool with crossed arms')).toBe(false);
    expect(isUnsupportedMultiPersonPrompt('standing with feet together and hands together')).toBe(false);
  });
});
