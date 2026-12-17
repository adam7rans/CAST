import React from 'react';
import { VideoPositionSection } from '../ParamControls';
import { VideoPositionAnimationSection } from '../VideoPositionAnimationSection';
import { DEFAULT_VIDEO_POSITION, DEFAULT_VIDEO_POSITION_ANIMATION, type VideoShaderParams } from '../../lib/types';
import { StageListEditor } from './StageListEditor';

interface Props {
  vid: VideoShaderParams;
  setVid: React.Dispatch<React.SetStateAction<VideoShaderParams>>;
  playheadSecond: number;
}

/** Video pipeline: the source row holds position, then the shader stages. */
export function PipelineEditor({ vid, setVid, playheadSecond }: Props) {
  // A static inspector does not need to rebuild its effect rows on every video frame.
  const animated = React.useMemo(
    () =>
      Object.values(vid.positionAnimation).some((range) => range.enabled) ||
      vid.pipeline?.some((stage) => Object.values(stage.animation ?? {}).some((range) => range.enabled)),
    [vid.positionAnimation, vid.pipeline],
  );
  return <PipelineView vid={vid} setVid={setVid} playheadSecond={animated ? playheadSecond : 0} />;
}

const PipelineView = React.memo(({ vid, setVid, playheadSecond }: Props) => (
  <StageListEditor
    stages={vid.pipeline ?? []}
    setStages={(next) => setVid((v) => ({ ...v, pipeline: next }))}
    sourceLabel="Source · position"
    playheadSecond={playheadSecond}
    sourceControls={
      <>
        <VideoPositionSection
          value={vid}
          onChange={setVid}
          animationTime={playheadSecond}
          onReset={() => setVid((v) => ({ ...v, ...DEFAULT_VIDEO_POSITION }))}
        />
        <VideoPositionAnimationSection
          value={vid}
          onChange={setVid}
          onReset={() => setVid((v) => ({ ...v, ...DEFAULT_VIDEO_POSITION_ANIMATION }))}
        />
      </>
    }
  />
));
