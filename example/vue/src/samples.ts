export interface Sample {
  name: string
  title: string
  tags: string
  snippet: string
  group: string
}
const data: Record<string, string[][]> = {
  'Controls & input': [
    ['Button', 'Action', '', '<Button text="Tap me" @tap="onTap" />'],
    ['Switch', 'Toggle', '', '<Switch v-model="checked" />'],
    ['Slider', 'Range', '', '<Slider v-model="value" :maxValue="100" />'],
    ['TextField', 'Single line', '', '<TextField v-model="text" hint="Enter text" />'],
    ['TextView', 'Multiline', '', '<TextView v-model="text" hint="Enter text" />'],
    ['SearchBar', 'Search', '', '<SearchBar v-model="text" hint="Search" />'],
  ],
  'Text & media': [
    ['Label', 'Word wrap', '', '<Label :text="content" textWrap="true" />'],
    [
      'FormattedString',
      'Rich text',
      'Span',
      '<Label><FormattedString>\n  <Span text="Hello, " />\n  <Span fontWeight="bold" text="NativeScript" />\n</FormattedString></Label>',
    ],
    ['Image', 'Photo', '', '<Image src="~/assets/lake.jpg" stretch="aspectFill" />'],
    ['HtmlView', 'HTML fragment', '', '<HtmlView :html="fragment" />'],
    ['WebView', 'Document', '', '<WebView :src="documentHtml" />'],
  ],
  'Pickers & feedback': [
    ['ListPicker', 'Options', '', '<ListPicker :items="cities" v-model="index" />'],
    ['DatePicker', 'Date', '', '<DatePicker v-model="date" />'],
    ['TimePicker', 'Time', '', '<TimePicker v-model="time" />'],
    [
      'SegmentedBar',
      'Segments',
      'SegmentedBarItem',
      '<SegmentedBar v-model="index">\n  <SegmentedBarItem v-for="city in cities" :title="city" />\n</SegmentedBar>',
    ],
    ['Progress', 'Progress bar', '', '<Progress :value="value" :maxValue="100" />'],
    ['ActivityIndicator', 'Loading', '', '<ActivityIndicator :busy="busy" />'],
  ],
  'Lists & scrolling': [
    [
      'ScrollView',
      'Scrolling',
      '',
      '<ScrollView @scroll="onScroll">\n  <StackLayout>…</StackLayout>\n</ScrollView>',
    ],
    [
      'ListView',
      'Recycling',
      '',
      '<ListView :items="items" rowHeight="48">\n  <template #default="{item}"><Label height="48" :text="item" /></template>\n</ListView>',
    ],
    ['Repeater', 'Repeating items', '', '<Repeater :items="cities" />'],
  ],
  'Navigation & dialogs': [
    ['Frame', 'Page stack', 'Page', '<Frame><Page>…</Page></Frame>'],
    [
      'ActionBar',
      'Header',
      'NavigationButton ActionItem',
      '<ActionBar :title="title">\n  <NavigationButton text="Back" />\n  <ActionItem text="Reset" />\n</ActionBar>',
    ],
    [
      'TabView',
      'Tabs',
      'TabViewItem',
      '<TabView v-model="index">\n  <TabViewItem title="Kyoto"><Label text="Kyoto" /></TabViewItem>\n</TabView>',
    ],
    [
      'Dialogs',
      'System prompts',
      'alert confirm prompt login action',
      'const result = await Dialogs.confirm({ message: "Continue?" })',
    ],
  ],
  'Layouts & containers': [
    ['GridLayout', 'Grid', '', '<GridLayout columns="*,2*" rows="auto,*">…</GridLayout>'],
    ['StackLayout', 'Stack', '', '<StackLayout orientation="vertical">…</StackLayout>'],
    ['FlexboxLayout', 'Flexbox', '', '<FlexboxLayout justifyContent="space-between">…</FlexboxLayout>'],
    ['DockLayout', 'Docking', '', '<DockLayout><Label dock="top" text="A" />…</DockLayout>'],
    ['WrapLayout', 'Wrapping', '', '<WrapLayout>…</WrapLayout>'],
    [
      'AbsoluteLayout',
      'Positioning',
      '',
      '<AbsoluteLayout><Label left="32" top="16" text="B" /></AbsoluteLayout>',
    ],
    ['RootLayout', 'Overlays', '', '<RootLayout>…</RootLayout>'],
    ['ContentView', 'Single child', '', '<ContentView><Label text="A" /></ContentView>'],
    ['ProxyViewContainer', 'Grouping', '', '<ProxyViewContainer><Label text="A" /></ProxyViewContainer>'],
    ['Placeholder', 'Embedding', '', '<Placeholder @creatingView="createPlaceholder" />'],
    ['SplitView', 'Split panes', '', '<SplitView><Frame /><Frame /></SplitView>'],
    [
      'LiquidGlass',
      'Glass effect',
      'LiquidGlassContainer',
      '<LiquidGlassContainer><LiquidGlass>…</LiquidGlass></LiquidGlassContainer>',
    ],
  ],
}
export const groups = Object.entries(data).map(([group, entries]) => ({
  group,
  entries: entries.map(([name, title, tags, snippet]) => ({ name, title, tags, snippet, group })),
}))
export const samples = groups.flatMap((g) => g.entries)
