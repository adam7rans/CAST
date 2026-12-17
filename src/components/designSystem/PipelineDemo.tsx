import React, { useState } from 'react';
import { InterfaceComparison } from '../ui/InterfaceComparison';
import { PipelineEditor } from '../pipeline/PipelineEditor';
import { createStage } from '../../lib/pipeline/registry';
import { DEFAULT_VIDEO, type VideoShaderParams } from '../../lib/types';

export function PipelineDemo() {
  const [vid, setVid] = useState<VideoShaderParams>(() => ({
    ...DEFAULT_VIDEO,
    pipeline: [createStage('distort'), createStage('image'), createStage('dither', { enabled: false })],
  }));
  return (
    <section className="ds-section" id="pipeline">
      <h2>Effect pipeline</h2>
      <p>Try both layouts with the same effects. These changes stay in this example and reset on reload.</p>
      <div style={{ display: 'flex', marginBottom: 12 }}>
        <InterfaceComparison />
      </div>
      <div className="ds-inspector" style={{ width: 'min(440px,100%)' }}>
        <PipelineEditor vid={vid} setVid={setVid} playheadSecond={0} />
      </div>
    </section>
  );
}
