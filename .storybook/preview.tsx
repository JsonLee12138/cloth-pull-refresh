import type { Preview } from "@storybook/react-vite";
import { BilingualDocsPage } from "../stories/BilingualDocsPage.tsx";

const preview: Preview = {
  globalTypes: {
    locale: {
      name: "Locale",
      description: "Documentation & Story language",
      defaultValue: "en",
      toolbar: {
        icon: "globe",
        dynamicTitle: true,
        items: [
          { value: "en", right: "EN", title: "English" },
          { value: "zh", right: "中文", title: "中文" },
        ],
      },
    },
  },
  initialGlobals: {
    locale: "en",
  },
  parameters: {
    controls: {
      expanded: true,
    },
    docs: {
      page: BilingualDocsPage,
      toc: true,
    },
  },
};

export default preview;
