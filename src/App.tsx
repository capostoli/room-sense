import { useEffect } from 'react';
import { usePhotos } from './state/photos';
import { useAnalysis } from './state/useAnalysis';
import { ResponseChart } from './ui/charts/ResponseChart';
import { DevicePanel } from './ui/DevicePanel';
import { ModelNotes } from './ui/ModelNotes';
import { RoomPanel } from './ui/RoomPanel';
import { Scene3D } from './ui/Scene3D';
import { SceneOverlay } from './ui/SceneOverlay';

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
      </header>
      <main className="app-main">
        <aside className="column column-side" aria-label="Room">
          <RoomPanel acoustics={analysis.acoustics} />
        </aside>
        <div className="column column-center">
          <div className="scene-wrap">
            <Scene3D analysis={analysis} />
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
