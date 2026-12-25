// The five accents of shadowgrey000.vercel.app, also shown as swatches in the top bar.
globalThis.ACCENTS = { cyan: '#79c7d6', red: '#ff4545', green: '#50c878', purple: '#b388ff', amber: '#ffab40' }

const shadow = Object.fromEntries(Object.entries(ACCENTS).map(([name, accent]) => ['shadow-' + name, {
  name: 'shadow ' + name,
  colors: {
    bg1: '#262626', bg2: '#1c1c1c', bg3: '#141414', bg4: '#0c0c0c',
    text1: '#eeeeee', text2: '#cecece', text3: '#b4b4b4', text4: '#969696', text5: '#666666',
    accent1: accent, accent2: accent,
    red: '#ff4545', green: '#50c878', blue: '#79c7d6', yellow: '#ffab40', purple: '#b388ff', tint: '#b8b8b8',
  },
}]))

// The other palettes are from github.com/refact0r/system24 (MIT), converted to hex.
globalThis.FLAVORS = {
  ...shadow,
  'system24': { name: 'system24', colors: { bg1: '#303030', bg2: '#262626', bg3: '#1d1d1d', bg4: '#141414', text1: '#eeeeee', text2: '#cecece', text3: '#aeaeae', text4: '#808080', text5: '#484848', accent1: '#c598e7', accent2: '#b589d6', red: '#df7a9b', green: '#3bb693', blue: '#35afc9', yellow: '#cbaa4b', purple: '#b589d6', tint: '#6f6f6f' } },
  'catppuccin-mocha': { name: 'catppuccin mocha', colors: { bg1: '#45475a', bg2: '#313244', bg3: '#181825', bg4: '#1e1e2e', text1: '#eaeefa', text2: '#cdd6f4', text3: '#bac2de', text4: '#7f849c', text5: '#585b70', accent1: '#d8bdf9', accent2: '#caa6f7', red: '#f38ca9', green: '#a6e3a1', blue: '#74c6ec', yellow: '#f9e1ae', purple: '#caa6f7', tint: '#757899' } },
  'catppuccin-macchiato': { name: 'catppuccin macchiato', colors: { bg1: '#494d64', bg2: '#363a4f', bg3: '#1e2030', bg4: '#24273a', text1: '#eaedfb', text2: '#cad3f5', text3: '#b8c0e0', text4: '#8087a2', text5: '#5b6078', accent1: '#d6b9f8', accent2: '#c8a2f6', red: '#ed8796', green: '#a6da95', blue: '#7cc3e4', yellow: '#eed4a0', purple: '#c8a2f6', tint: '#757b99' } },
  'everforest': { name: 'everforest', colors: { bg1: '#3c474c', bg2: '#343f44', bg3: '#232a2e', bg4: '#2c343a', text1: '#eaddc0', text2: '#d3c6aa', text3: '#d3c6aa', text4: '#aa9d82', text5: '#435148', accent1: '#a6bf7f', accent2: '#a6bf7f', red: '#e77e80', green: '#a6bf7f', blue: '#7fbbb3', yellow: '#dcbd80', purple: '#d699b6', tint: '#7c9394' } },
  'nord': { name: 'nord', colors: { bg1: '#434c5e', bg2: '#3b4252', bg3: '#272b35', bg4: '#2e3440', text1: '#eceff4', text2: '#e5e9f0', text3: '#d8dee9', text4: '#9aa5bc', text5: '#4c566a', accent1: '#99c9d6', accent2: '#88c0d0', red: '#bf616a', green: '#a3be8c', blue: '#88c0d0', yellow: '#ebcb8b', purple: '#b48ead', tint: '#667799' } },
  'rose-pine': { name: 'rosé pine', colors: { bg1: '#322e4d', bg2: '#252239', bg3: '#201d2f', bg4: '#1a1825', text1: '#edecf9', text2: '#deddf4', text3: '#c0bddb', text4: '#918daa', text5: '#6e6986', accent1: '#f4cecd', accent2: '#ebbcba', red: '#eb6f92', green: '#31748f', blue: '#9ccfd8', yellow: '#f6c177', purple: '#c4a7e7', tint: '#58527a' } },
  'rose-pine-moon': { name: 'rosé pine moon', colors: { bg1: '#454063', bg2: '#383450', bg3: '#2a273f', bg4: '#232136', text1: '#edecf9', text2: '#deddf4', text3: '#c0bddb', text4: '#918daa', text5: '#6e6986', accent1: '#eeadaa', accent2: '#e99895', red: '#eb6f93', green: '#3e91b1', blue: '#9dcfd8', yellow: '#f6c279', purple: '#c4a7e7', tint: '#635c8a' } },
  'tokyo-night': { name: 'tokyo night', colors: { bg1: '#32364e', bg2: '#262a3b', bg3: '#16161d', bg4: '#1a1b26', text1: '#e9ecfc', text2: '#c0caf5', text3: '#a9b1d6', text4: '#717aa2', text5: '#414868', accent1: '#8fb3fe', accent2: '#78a0f7', red: '#f7788f', green: '#9dce69', blue: '#78a0f7', yellow: '#e0af67', purple: '#bc9cf7', tint: '#525d80' } },
  'vencord': { name: 'vencord', colors: { bg1: '#433f3d', bg2: '#3c3836', bg3: '#31302f', bg4: '#282828', text1: '#f1e9da', text2: '#e4d2b4', text3: '#d4be98', text4: '#a79a83', text5: '#6d6455', accent1: '#db9aab', accent2: '#d3869b', red: '#ea6962', green: '#a8b665', blue: '#7caea3', yellow: '#d8a656', purple: '#d3869b', tint: '#696563' } },
  'light': { name: 'light', colors: { bg1: '#c4c4c4', bg2: '#d1d1d1', bg3: '#dedede', bg4: '#ebebeb', text1: '#161616', text2: '#222222', text3: '#2e2e2e', text4: '#636363', text5: '#9e9e9e', accent1: '#a679c6', accent2: '#b589d6', red: '#df7a9b', green: '#3bb693', blue: '#35afc9', yellow: '#cbaa4b', purple: '#b589d6', tint: '#636363' } },
}
