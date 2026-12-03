package chat.vera.mediatools

import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector

/**
 * Only software decoders: slower, but a second chance for a video a
 * hardware decoder can't read (10-bit HDR from the camera, on some
 * phones). Media3 already reads Dolby Vision profile 8 as the HEVC it's
 * built on when there's no Dolby Vision decoder, through the same
 * selector.
 */
@UnstableApi
internal val readInSoftware = MediaCodecSelector { mimeType, secure, tunneling ->
  MediaCodecSelector.DEFAULT.getDecoderInfos(mimeType, secure, tunneling).filter { it.softwareOnly }
}
