import { Component, lazy, Suspense, useEffect, type ReactNode } from 'react';
import { usePhotos } from './state/photos';
import { useAnalysis } from './state/useAnalysis';
import { ResponseChart } from './ui/charts/ResponseChart';
import { DevicePanel } from './ui/DevicePanel';
import { ModelNotes } from './ui/ModelNotes';
import { RoomPanel } from './ui/RoomPanel';
import { SceneOverlay } from './ui/SceneOverlay';

/**
 * The 3D view has three.js, which is the largest part of the app. It is in a
 * separate file of the build. The download starts with the page, and the
 * panels and the charts show before the download is complete.
 */
const sceneModule = import('./ui/Scene3D');
const Scene3D = lazy(() => sceneModule.then((module) => ({ default: module.Scene3D })));

/** Shows a message in the place of the 3D view if its code does not load. The panels continue to work. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="scene scene-message" role="alert">
          The 3D view did not load. Load the page again.
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const analysis = useAnalysis();

  useEffect(() => {
    void usePhotos.getState().load();
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Room Sense</h1>
        <p>See how a speaker sounds in your room before you buy it.</p>
        <p className="app-header-note">All results are model estimates, not measurements.</p>
      </header>
      <main className="app-main">
        <aside className="column column-side" aria-label="Room">
          <RoomPanel acoustics={analysis.acoustics} />
        </aside>
        <div className="column column-center">
          <div className="scene-wrap">
            <SceneBoundary>
              <Suspense
                fallback={
                  <div className="scene scene-message" role="status">
                    The 3D view loads.
                  </div>
                }
              >
                <Scene3D analysis={analysis} />
              </Suspense>
            </SceneBoundary>
            <SceneOverlay analysis={analysis} />
          </div>
          <ResponseChart
            setups={analysis.setups}
            activeId={analysis.active.setup.id}
            transitionHz={analysis.acoustics.transitionHz}
          />
          <ModelNotes />
        </div>
        <aside className="column column-side" aria-label="Devices">
          <DevicePanel analysis={analysis} />
        </aside>
      </main>
    </div>
  );
}
