import { Image, type StyleProp, type ImageStyle } from 'react-native';

import logoLight from '../../../assets/brand/tq-shreds-logo-transparent.png';
import logoDark from '../../../assets/brand/tq-shreds-logo-dark.png';
import { useTheme } from '../../lib/theme';

const logoAsset = Image.resolveAssetSource(logoLight);

/**
 * Native aspect ratio of the transparent logo variants. Falls back to the
 * known source ratio when the asset metadata is unavailable.
 */
const LOGO_ASPECT_RATIO =
  logoAsset && logoAsset.width && logoAsset.height
    ? logoAsset.width / logoAsset.height
    : 820 / 618;

interface AppLogoProps {
  /** Rendered height in dp. Width follows the asset's aspect ratio. */
  height?: number;
  /** Optional spacing, e.g. marginRight next to a back button. */
  style?: StyleProp<ImageStyle>;
}

/**
 * The TQ Shreds brand mark. Both variants are transparent-background PNGs
 * generated from original vector geometry: the light theme uses ink/orange,
 * the dark theme uses cream/orange, so neither needs a container or blend.
 */
export default function AppLogo({ height = 44, style }: AppLogoProps) {
  const { isDark } = useTheme();
  const width = Math.round(height * LOGO_ASPECT_RATIO);
  return (
    <Image
      accessibilityLabel="TQ Shreds logo"
      resizeMode="contain"
      source={isDark ? logoDark : logoLight}
      style={[{ height, width }, style]}
    />
  );
}
