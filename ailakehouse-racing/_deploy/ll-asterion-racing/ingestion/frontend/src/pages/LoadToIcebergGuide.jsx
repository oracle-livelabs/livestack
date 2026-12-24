import SilverProcessGuide from './SilverProcessGuide';

const GUIDE = {
  title: 'Load Data to Iceberg Catalog Server',
  description: 'This demo shows how Asterion can use Oracle Data Transforms to load data into an Apache Iceberg table managed by an external Iceberg Catalog Server, creating a governed lakehouse source for downstream processing.',
  importance: 'icebergCatalogServer',
  markdownUrl: new URL('/workshop-guides/load-to-iceberg/load-to-iceberg.md', window.location.origin).href,
  imageDirectoryUrl: new URL('/workshop-guides/load-to-iceberg/images/', window.location.origin).href,
  sourceUrl: new URL('/workshop-guides/load-to-iceberg/load-to-iceberg.md', window.location.origin).href,
  sourceDirectoryUrl: new URL('/workshop-guides/load-to-iceberg/', window.location.origin).href,
  loadingDescription: 'Loading the workshop instructions for Iceberg publication.',
  guideLabel: 'LiveLabs load-to-Iceberg guide',
};

export default function LoadToIcebergGuide({ dataTransformsUrl, hasLakehouseConnection, pgPassword }) {
  return (
    <SilverProcessGuide
      dataTransformsUrl={dataTransformsUrl}
      hasLakehouseConnection={hasLakehouseConnection}
      pgPassword={pgPassword}
      guide={GUIDE}
    />
  );
}
