import {defineTheme} from '@astryxdesign/core/theme';
import {themePalette} from '@astryxdesign/core/palette';
import {neutralTheme} from '@astryxdesign/theme-neutral';

/** A snowy Christmas night drawn in pixels. Dark-only. */
export const colorModes = ['dark'];

const PIXEL_FONT = {
  family: 'Galmuri11',
  fallbacks: '"Galmuri9", ui-monospace, monospace',
};

export const jingleTheme = defineTheme({
  name: 'jingle',
  extends: neutralTheme,
  palette: themePalette({
    accent: '#d7263d',
    neutral: '#1f4d3a',
    success: '#3fa34d',
    warning: '#f2c14e',
    danger: '#ff5a5f',
    info: '#7fc8f8',
    recipe: 'astryx-oklch-v2',
  }),
  typography: {
    scale: {base: 13, ratio: 1.22},
    body: PIXEL_FONT,
    heading: {...PIXEL_FONT, family: 'Galmuri14'},
    code: {family: 'GalmuriMono11', fallbacks: 'ui-monospace, monospace'},
  },
  radius: {base: 0, multiplier: 0},
  motion: {tempo: 0.8, character: 'crisp'},
  tokens: {
    '--color-background-body': ['#0c1f17', '#0c1f17'],
    '--color-background-surface': ['#13301f', '#13301f'],
    '--color-background-card': ['#163a26', '#163a26'],
    '--color-background-muted': ['#1c4530', '#1c4530'],
    '--color-text-primary': ['#fbf6ea', '#fbf6ea'],
    '--color-text-secondary': ['#c9d8c5', '#c9d8c5'],
    '--color-border': ['#2f6a4c', '#2f6a4c'],
    '--color-border-emphasized': ['#fbf6ea', '#fbf6ea'],
    '--color-accent': ['#d7263d', '#d7263d'],
    '--color-on-accent': ['#fffaf0', '#fffaf0'],
    '--color-text-accent': ['#ff8a8a', '#ff8a8a'],
    '--color-icon-accent': ['#ff8a8a', '#ff8a8a'],
    '--color-track': ['#2f6a4c', '#2f6a4c'],
    '--color-text-disabled': ['#7f9e8b', '#7f9e8b'],
    '--color-icon-disabled': ['#7f9e8b', '#7f9e8b'],
  },
  components: {
    button: {
      base: {
        borderRadius: '0px',
        boxShadow: '3px 3px 0 0 #06120c',
      },
    },
    card: {
      base: {
        borderRadius: '0px',
        borderWidth: '3px',
        borderStyle: 'solid',
        borderColor: '#fbf6ea',
        boxShadow: '6px 6px 0 0 #06120c',
      },
    },
    'selectable-card': {
      base: {
        borderColor: '#2f6a4c',
        cursor: 'pointer',
      },
      'selected:true': {
        borderColor: '#f2c14e',
        backgroundColor: '#1f4d3a',
        boxShadow: '6px 6px 0 0 #06120c, 0 0 0 3px #f2c14e',
      },
      disabled: {
        opacity: '0.45',
      },
    },
  },
});
