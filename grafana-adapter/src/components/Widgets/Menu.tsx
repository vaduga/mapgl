import { css } from '@emotion/css';
import { EventBus, GrafanaTheme2, PanelData } from '@grafana/data';
import { useStyles2 } from '@grafana/ui';
import { observer } from 'mobx-react-lite';
import React from 'react';

import { LayerSwitcher, type LayerSwitcherProps } from '@vaduga/mapgl-core/components';
import type { Graph } from '@vaduga/mapgl-core/graph/main';
import type { SelectionRequest } from '@vaduga/mapgl-core/runtime';
import ReactSelectSearch from './ReactSelectSearch';

export interface MenuActionContext<TRootStore = unknown, TPanel = unknown, TOptions = unknown> {
  data: PanelData;
  eventBus?: EventBus;
  options: TOptions;
  panel: TPanel;
  rootStore: TRootStore;
}

export interface MenuAction<TRootStore = unknown, TPanel = unknown, TOptions = unknown> {
  id: string;
  render: (context: MenuActionContext<TRootStore, TPanel, TOptions>) => React.ReactNode;
}

export interface MenuProps<TRootStore = unknown, TPanel = unknown, TOptions = unknown> {
  onSelect: (request: SelectionRequest) => void;
  layerSwitcher?: LayerSwitcherProps;
  actions?: Array<MenuAction<TRootStore, TPanel, TOptions>>;
  data: PanelData;
  eventBus?: EventBus;
  options: TOptions;
  panel: TPanel;
  rootStore: TRootStore;
  graph: Graph;
}

interface RootStoreWithSelection {
  pointStore: {
    getSelectedNode?: { id?: string } | null;
  };
}

const Menu = <
  TRootStore extends RootStoreWithSelection = RootStoreWithSelection,
  TPanel = unknown,
  TOptions = unknown,
>({
  graph,
  layerSwitcher,
  actions = [],
  data,
  eventBus,
  options,
  panel,
  rootStore,
  onSelect,
}: MenuProps<TRootStore, TPanel, TOptions>) => {
  const s = useStyles2(getStyles);
  const actionContext: MenuActionContext<TRootStore, TPanel, TOptions> = {
    data,
    eventBus,
    options,
    panel,
    rootStore,
  };

  return (
    <div className={s.myMenu}>
      <div className={s.inlineRow}>
        {layerSwitcher && (
          <LayerSwitcher
            {...layerSwitcher}
            showChildrenWhenCollapsed={Boolean(rootStore.pointStore.getSelectedNode?.id)}
          >
            <ReactSelectSearch
              isMainLocSearch
              data={data}
              options={options}
              rootStore={rootStore}
              graph={graph}
              onSelect={onSelect}
            />
          </LayerSwitcher>
        )}
        {actions.map((action) => (
          <React.Fragment key={action.id}>{action.render(actionContext)}</React.Fragment>
        ))}
      </div>
    </div>
  );
};

export default observer(Menu);

const getStyles = (theme: GrafanaTheme2) => {
  return {
    inlineRow: css`
      display: flex;
      align-items: center;
      gap: ${theme.spacing(1)};
      pointer-events: all;
    `,
    myMenu: css`
      color: ${theme.colors.text.secondary};
      font-size: ${theme.typography.bodySmall.fontSize};
      position: absolute;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      z-index: ${theme.zIndex.dropdown};
      top: ${theme.spacing(1)};
      left: ${theme.spacing(1)};
      bottom: ${theme.spacing(1)};
      width: auto;
      background: none;
      pointer-events: none;
    `,
  };
};
