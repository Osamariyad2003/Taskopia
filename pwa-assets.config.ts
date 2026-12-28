import {
  defineConfig,
  minimal2023Preset as preset,
} from '@vite-pwa/assets-generator/config'

export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...preset,
    maskable: {
      ...preset.maskable,
      padding: 0.3,
      resizeOptions: { background: '#ecfdf5' },
    },
    apple: {
      ...preset.apple,
      padding: 0.3,
      resizeOptions: { background: '#ecfdf5' },
    },
  },
  images: ['public/favicon.svg'],
})
