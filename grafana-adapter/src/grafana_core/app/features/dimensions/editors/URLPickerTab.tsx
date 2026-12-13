import { useMapglPlugin } from '../../../../../plugin-factory/pluginRuntime';
import { css } from '@emotion/css';
import React, { Dispatch, SetStateAction } from 'react';

import { GrafanaTheme2 } from '@grafana/data';
import { Field, Input, Label, useStyles2 } from '@grafana/ui';
import { ResourceIconPreview } from './ResourceIconPreview';
import { t } from '@vaduga/mapgl-core/utils/i18n';

import { getPublicOrAbsoluteUrl, getResourceDisplayName, isBundledIconUrl } from '../resource';
import { MediaType } from '../types';

interface Props {
  newValue: string;
  setNewValue: Dispatch<SetStateAction<string>>;
  mediaType: MediaType;
}

export const URLPickerTab = (props: Props) => {
  const { newValue, setNewValue, mediaType } = props;
  const styles = useStyles2(getStyles);

  const { pluginId } = useMapglPlugin();
  const imgSrc = getPublicOrAbsoluteUrl(newValue!, pluginId);

  const resourcePath = newValue.split(/[?#]/, 1)[0];
  const name = getResourceDisplayName(resourcePath.split('/').pop() || resourcePath);

  return (
    <>
      <Field>
        <Input onChange={(e) => setNewValue(e.currentTarget.value)} value={newValue} />
      </Field>
      <div className={styles.iconContainer}>
        <Field label={t('dimensions.urlpicker-tab.label-preview', 'Preview')}>
          <div className={styles.iconPreview}>
            {mediaType === MediaType.Icon && newValue && (
              <ResourceIconPreview src={imgSrc} bundled={isBundledIconUrl(imgSrc, pluginId)} className={styles.img} />
            )}
            {mediaType === MediaType.Image && newValue && (
              <img src={imgSrc} alt="Preview of the selected URL" className={styles.img} />
            )}
          </div>
        </Field>
        <Label>{name}</Label>
      </div>
    </>
  );
};

const getStyles = (theme: GrafanaTheme2) => ({
  iconContainer: css({
    display: 'flex',
    flexDirection: 'column',
    width: '80%',
    alignItems: 'center',
    alignSelf: 'center',
  }),
  iconPreview: css({
    width: '238px',
    height: '198px',
    border: `1px solid ${theme.colors.border.medium}`,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  }),
  img: css({
    width: '147px',
    height: '147px',
    objectFit: 'contain',
    textAlign: 'center',
  }),
});
