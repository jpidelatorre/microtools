import {
  ApplicationConfig,
  isDevMode,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideMicrotools, provideWorkbench } from '@microtools/core';
import {
  dataFormatStudio,
  dataFormatStudioUi,
  diffStudio,
  diffStudioUi,
  textTransformerStudio,
  tracerTool,
} from '@microtools/tools';
import { provideMonaco, provideToolUi } from '@microtools/ui';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideMicrotools(tracerTool, dataFormatStudio, textTransformerStudio, diffStudio),
    provideWorkbench({ defaultToolId: dataFormatStudio.id }),
    provideToolUi(dataFormatStudioUi, diffStudioUi),
    provideMonaco({
      getWorker: (_moduleId: string, label: string) => {
        if (label === 'json') {
          return new Worker(new URL('./monaco-workers/json.worker', import.meta.url), {
            type: 'module',
          });
        }
        return new Worker(new URL('./monaco-workers/editor.worker', import.meta.url), {
          type: 'module',
        });
      },
    }),
  ],
};
