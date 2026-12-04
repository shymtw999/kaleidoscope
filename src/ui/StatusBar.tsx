import { useStudio, useParam } from '../state/store';
import { STRUCTURES } from '../engine/MirrorSystem';
import { getMaterial } from '../engine/MaterialSystem';
import { PALETTE_MAP } from '../engine/ColorSystem';

/** Bottom-centre readout of the current optical configuration. */
export function StatusBar() {
  const structure = useParam('mirrorStructure');
  const count = useParam('mirrorCount');
  const material = useParam('material');
  const palette = useParam('palette');
  const paused = useStudio((s) => s.paused);
  const image = useStudio((s) => s.image);
  const st = STRUCTURES.find((s) => s.id === structure);
  return (
    <div className="ks-status" aria-live="polite">
      <span>{structure === 'radial' ? `${count} mirrors · D${count}` : st?.name}</span>
      <i />
      <span>{getMaterial(material).name}</span>
      <i />
      <span>{palette === 'custom' ? 'Custom palette' : PALETTE_MAP[palette]?.name}</span>
      {image && (
        <>
          <i />
          <span>Image source</span>
        </>
      )}
      {paused && (
        <>
          <i />
          <span className="ks-status__paused">Paused</span>
        </>
      )}
    </div>
  );
}
