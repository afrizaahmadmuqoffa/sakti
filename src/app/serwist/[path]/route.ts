import { spawnSync } from 'node:child_process';
import { createSerwistRoute } from '@serwist/turbopack';

function getRevision(): string {
  const git = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' });
  const hash = git.stdout?.trim();
  return hash || 'sakti-pwa-v1';
}

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    additionalPrecacheEntries: [{ url: '/~offline', revision: getRevision() }],
    swSrc: 'src/app/sw.ts',
    useNativeEsbuild: true,
  });
