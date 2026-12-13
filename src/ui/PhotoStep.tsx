import { useRef } from 'react';
import { SURFACE_IDS, type SurfaceId } from '../acoustics/types';
import { PHOTO_SCAN_ENABLED } from '../features';
import { describeUsage } from '../scan/scanCost';
import { MAX_PHOTOS, usePhotos } from '../state/photos';
import { useScan } from '../state/scan';
import { Section, SelectField } from './fields';
import { ScanReview } from './ScanReview';
import { SURFACE_LABELS } from './surfaceLabels';

const NO_SURFACE = 'none';

/**
 * The first step: the user adds photos of the room and gives each photo to a
 * surface. A scan can read the photos, or a room scan file, and propose the
 * room setup. All of this is optional: the user can also set up the room by hand.
 *
 * A production build has no photo scan until a live scan is verified (see
 * features.ts). The import of a room scan file stays.
 */
export function PhotoStep() {
  const photoInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const photos = usePhotos((s) => s.photos);
  const photoError = usePhotos((s) => s.error);
  const addPhotos = usePhotos((s) => s.addPhotos);
  const assign = usePhotos((s) => s.assign);
  const removePhoto = usePhotos((s) => s.removePhoto);

  const apiKey = useScan((s) => s.apiKey);
  const rememberKey = useScan((s) => s.rememberKey);
  const usage = useScan((s) => s.usage);
  const busy = useScan((s) => s.busy);
  const scanError = useScan((s) => s.error);
  const message = useScan((s) => s.message);
  const proposal = useScan((s) => s.proposal);
  const proposalId = useScan((s) => s.proposalId);
  const setApiKey = useScan((s) => s.setApiKey);
  const setRememberKey = useScan((s) => s.setRememberKey);
  const removeKey = useScan((s) => s.removeKey);
  const scanPhotos = useScan((s) => s.scanPhotos);
  const importRoomPlan = useScan((s) => s.importRoomPlan);

  const canScan = photos.length > 0 && apiKey.length > 0 && !busy;
  let scanHint = '';
  if (photos.length === 0) scanHint = 'Add a minimum of one photo to start a scan.';
  else if (!apiKey) scanHint = 'Type your Anthropic API key to start a scan.';

  return (
    <Section title="1. Add photos of your room">
      <p className="help">
        Add one or more photos of the room. Then select the surface that each photo shows. The photo shows
        on that surface in the 3D view.
      </p>
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 0) void addPhotos(files);
          e.target.value = '';
        }}
      />
      <button
        type="button"
        className="button"
        disabled={photos.length >= MAX_PHOTOS}
        onClick={() => photoInput.current?.click()}
      >
        Add photos
      </button>

      {photos.length > 0 && (
        <ul className="photo-list" aria-label="Photos of the room">
          {photos.map((photo, i) => (
            <li key={photo.id} className="photo-row">
              <img
                className="photo-thumb"
                src={photo.url}
                alt={`Photo ${i + 1}${photo.surface ? `, ${SURFACE_LABELS[photo.surface].toLowerCase()}` : ''}`}
              />
              <SelectField
                label={`Surface of photo ${i + 1}`}
                value={photo.surface ?? NO_SURFACE}
                onChange={(value) => void assign(photo.id, value === NO_SURFACE ? null : (value as SurfaceId))}
              >
                <option value={NO_SURFACE}>No surface</option>
                {SURFACE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {SURFACE_LABELS[id]}
                  </option>
                ))}
              </SelectField>
              <button
                type="button"
                className="button-icon"
                aria-label={`Remove photo ${i + 1}`}
                onClick={() => void removePhoto(photo.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {photoError && (
        <p className="error" role="alert">
          {photoError}
        </p>
      )}

      {PHOTO_SCAN_ENABLED ? (
        <div className="step-part">
          <h3>Scan the photos</h3>
          <p className="help">
            A scan reads the photos and proposes the finish of each surface, the windows, doors, rugs, and
            curtains, and the people and furniture. You examine each proposal before it changes the room.
          </p>
          <p className="notice">
            A scan sends your photos to the Anthropic API. It uses your Anthropic API key, and Anthropic bills
            the scan to that key. If you do not start a scan, your photos stay in this browser.
          </p>
          <label className="field">
            <span className="field-label">Anthropic API key</span>
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </label>
          <label className="check key-remember">
            <input type="checkbox" checked={rememberKey} onChange={(e) => setRememberKey(e.target.checked)} />
            <span>Remember the key on this computer</span>
          </label>
          <p className="help">
            {rememberKey
              ? 'The key stays in the storage of this browser until you remove it. Do not use this on a shared computer.'
              : 'The app keeps the key only while this page is open.'}
          </p>
          <div className="step-actions">
            <button type="button" className="button button-primary" disabled={!canScan} onClick={() => void scanPhotos()}>
              {busy ? 'Scan in progress' : 'Scan the photos'}
            </button>
            {apiKey && (
              <button type="button" className="button-quiet" onClick={removeKey}>
                Remove the key
              </button>
            )}
          </div>
          {scanHint && <p className="help">{scanHint}</p>}
          <p className="help" role="status">
            {busy ? 'The scan can take one minute. The photos are with the Anthropic API now.' : ''}
          </p>
          {usage && <p className="help">{describeUsage(usage)}</p>}
        </div>
      ) : (
        <div className="step-part">
          <p className="help">
            The scan of photos is not available on this site at this time. Your photos stay in this browser.
            You can import a room scan file, or set up the room by hand in steps 2 and 3.
          </p>
        </div>
      )}

      <div className="step-part">
        <h3>{PHOTO_SCAN_ENABLED ? 'Or import a room scan file' : 'Import a room scan file'}</h3>
        <p className="help">
          An iPhone or iPad with LiDAR can measure a room. An app that uses Apple RoomPlan can save the scan
          as a JSON file. The file gives the room size, the doors, the windows, and the furniture. The file
          stays in this browser.
        </p>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importRoomPlan(file);
            e.target.value = '';
          }}
        />
        <button type="button" className="button" onClick={() => fileInput.current?.click()}>
          Import a RoomPlan file
        </button>
      </div>

      {scanError && (
        <p className="error" role="alert">
          {scanError}
        </p>
      )}
      <p className="help" role="status">
        {message ?? ''}
      </p>
      {proposal && <ScanReview key={proposalId} proposal={proposal} />}
    </Section>
  );
}
