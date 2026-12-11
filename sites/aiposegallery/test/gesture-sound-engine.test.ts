import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGestureSound } from '../src/site/gesture-sound';

describe('local sound engine', () => {
  afterEach(() => { vi.unstubAllGlobals(); });
  it('creates a short quiet tone, cleans up nodes and closes idempotently', async () => {
    const parameter = { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() };
    const oscillator = { type: '', frequency: parameter, onended: null as null | (() => void), connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    const gain = { gain: parameter, connect: vi.fn(), disconnect: vi.fn() };
    const context = { state: 'running', currentTime: 4, destination: {}, resume: vi.fn(async () => {}), close: vi.fn(async () => {}), createOscillator: vi.fn(() => oscillator), createGain: vi.fn(() => gain) };
    vi.stubGlobal('window', { AudioContext: vi.fn(function() { return context; }) });
    const sound = createGestureSound();
    await sound.enable();
    sound.play();
    expect(oscillator.start).toHaveBeenCalledWith(4);
    expect(oscillator.stop).toHaveBeenCalledWith(4.19);
    expect(parameter.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.06, 4.02);
    oscillator.onended?.();
    expect(oscillator.disconnect).toHaveBeenCalledOnce();
    expect(gain.disconnect).toHaveBeenCalledOnce();
    sound.close(); sound.close();
    expect(context.close).toHaveBeenCalledOnce();
    expect(() => sound.play()).toThrow();
  });
  it('reports an unsupported browser without generating audio', () => {
    vi.stubGlobal('window', {});
    expect(() => createGestureSound()).toThrow('Audio unavailable');
  });
});
