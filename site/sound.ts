import { foleyPlayer } from '../packages/puppet/src/foley'

export function recordFoley(
  canvas: HTMLCanvasElement,
  useAAC: boolean,
): { track: MediaStreamTrack; stop(): void } | undefined {
  if (!window.AudioContext) return
  let context: AudioContext | undefined
  try {
    context = new AudioContext()
    const destination = context.createMediaStreamDestination()
    const [track] = destination.stream.getAudioTracks()
    // Keep the recording track active through quiet gaps between cues, about −90 dBFS.
    const floor = useAAC ? context.createConstantSource() : undefined
    if (floor) {
      floor.offset.value = 0.000032
      floor.connect(destination)
      floor.start()
    }
    const player = foleyPlayer(context, destination)
    const pickup = () => player.play('clack', 0.5)
    const cue = (event: Event) => {
      const { state, tossed } = (event as CustomEvent).detail
      if (state === 'released' && tossed) player.play('whoosh')
      if (state === 'caught') player.play('clack')
      if (state === 'hit') player.play('thud')
    }
    canvas.addEventListener('pickup', pickup)
    canvas.addEventListener('cue', cue)
    return {
      track,
      stop() {
        canvas.removeEventListener('pickup', pickup)
        canvas.removeEventListener('cue', cue)
        player.dispose()
        floor?.stop()
        track.stop()
        void context?.close()
      },
    }
  } catch {
    void context?.close()
    return undefined
  }
}
