import type { VideoFile } from '@/content/projects';

/**
 * <source> list for a <video>: AV1 first for browsers that can decode it (about 40% smaller at the
 * same quality), then H.264, which plays everywhere. Safari only reports AV1 support on devices with
 * a hardware decoder, so older iPhones and Macs fall through to H.264.
 */
export function VideoSources({ video }: { video: VideoFile }) {
  return (
    <>
      {video.av1 && <source src={video.av1} type='video/mp4; codecs="av01.0.08M.08"' />}
      <source src={video.h264} type="video/mp4" />
    </>
  );
}
