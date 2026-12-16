import React from "react";
import * as RadixTabs from "@radix-ui/react-tabs";

export interface TabDef {
  value: string;
  label: string;
  content: React.ReactNode;
}

export const Tabs: React.FC<{
  value: string;
  onValueChange: (val: string) => void;
  items: TabDef[];
}> = ({ value, onValueChange, items }) => (
  <RadixTabs.Root value={value} onValueChange={onValueChange} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <RadixTabs.List className="cs-tabs-list">
      {items.map((t) => (
        <RadixTabs.Trigger key={t.value} value={t.value} className="cs-tab-trigger">
          {t.label}
        </RadixTabs.Trigger>
      ))}
    </RadixTabs.List>
    {items.map((t) => (
      <RadixTabs.Content key={t.value} value={t.value}>
        {t.content}
      </RadixTabs.Content>
    ))}
  </RadixTabs.Root>
);
