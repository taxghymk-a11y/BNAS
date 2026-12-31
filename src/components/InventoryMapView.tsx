import React, { useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
} from '@vis.gl/react-google-maps';
import { MapPin, Maximize2 } from 'lucide-react';
import { InventorySite } from '../types';
import { resolveSiteImage } from '../utils/siteAssets';
import { getOwnershipTheme } from '../utils/ownershipColors';

interface SiteMarkerProps {
  site: InventorySite;
  isSelected: boolean;
  onSelect: (site: InventorySite) => void;
  onInspect: (site: InventorySite) => void;
}

const SiteAdvancedMarker: React.FC<SiteMarkerProps> = ({
  site,
  isSelected,
  onSelect,
  onInspect,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  const isInactive =
    site.inventoryStatus === 'Inactive' || site.status === 'Blocked';
  const ownTheme = getOwnershipTheme(site.ownership);
  const pinColors = ownTheme.pinColors;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: site.lat, lng: site.lng }}
        title={`${site.code} — ${site.location}`}
        onClick={() => onSelect(site)}
      >
        <Pin
          background={pinColors.background}
          borderColor={pinColors.borderColor}
          glyphColor={pinColors.glyphColor}
          scale={isSelected ? 1.25 : 1.0}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={290}
          onCloseClick={() => onSelect(site)}
        >
          <div className="p-1 text-slate-900">
            {resolveSiteImage(site.photos.gpsLongView) ? (
              <img
                src={resolveSiteImage(site.photos.gpsLongView)}
                alt={site.code}
                referrerPolicy="no-referrer"
                className="mb-2 h-28 w-full rounded object-cover"
              />
            ) : (
              <div className="mb-2 flex h-20 w-full items-center justify-center rounded border border-dashed border-slate-300 bg-slate-50 text-[11px] font-medium text-slate-400">
                No photo uploaded
              </div>
            )}
            <p className={`font-mono text-xs font-bold ${ownTheme.textClass}`}>
              {site.code} · {site.ownership} · {site.inventoryStatus || 'Active'}
            </p>
            <p className="mt-0.5 text-xs font-medium text-slate-700">
              {site.location}
            </p>
            <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
              {site.widthFt}×{site.heightFt} ft ({site.totalSqFt} Sq Ft) · {site.status}
            </p>
            {isInactive && site.inactiveReason && (
              <p className="mt-0.5 text-[11px] font-medium text-red-700">
                Reason: {site.inactiveReason}
              </p>
            )}
            {site.dateOfErection && (
              <p className="font-mono text-[10px] text-slate-500">
                Erected: {site.dateOfErection}
              </p>
            )}
            <p className="font-mono text-[10px] text-slate-400 tabular-nums">
              {site.lat.toFixed(4)}, {site.lng.toFixed(4)}
            </p>
            <button
              type="button"
              onClick={() => onInspect(site)}
              className="mt-2 inline-flex items-center gap-1 rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
            >
              <Maximize2 className="h-3 w-3" />
              Inspect Site & 5 Photos
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface MapInnerProps {
  sites: InventorySite[];
  selectedSite: InventorySite | null;
  onSelectSite: (site: InventorySite) => void;
  onInspectSite: (site: InventorySite) => void;
}

const GoogleMapInner: React.FC<MapInnerProps> = ({
  sites,
  selectedSite,
  onSelectSite,
  onInspectSite,
}) => {
  const status = useApiLoadingStatus();

  if (
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE
  ) {
    return (
      <CoordinateGridFallback
        sites={sites}
        selectedSite={selectedSite}
        onSelectSite={onSelectSite}
        onInspectSite={onInspectSite}
        notice="Google Maps API failed to authenticate or reached quota. Showing interactive Lat/Long coordinate matrix."
      />
    );
  }

  return (
    <div className="h-[540px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={{ lat: 26.155, lng: 92.25 }}
        defaultZoom={7}
        gestureHandling="greedy"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        style={{ width: '100%', height: '100%' }}
      >
        {sites.map((site) => (
          <SiteAdvancedMarker
            key={site.id}
            site={site}
            isSelected={selectedSite?.id === site.id}
            onSelect={(s) => onSelectSite(s)}
            onInspect={onInspectSite}
          />
        ))}
      </GoogleMap>
    </div>
  );
};

const CoordinateGridFallback: React.FC<
  MapInnerProps & { notice?: string }
> = ({ sites, selectedSite, onSelectSite, onInspectSite, notice }) => {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      {notice && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
          {notice}
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {sites.map((site) => {
          const ownTheme = getOwnershipTheme(site.ownership);
          return (
          <div
            key={site.id}
            onClick={() => onSelectSite(site)}
            className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
              ownTheme.cardClass
            } ${
              selectedSite?.id === site.id
                ? 'ring-2 ring-blue-700'
                : 'hover:brightness-95'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className={`h-4 w-4 shrink-0 ${ownTheme.textClass}`} />
                <span className="font-mono text-xs font-bold text-slate-900">
                  {site.code}
                </span>
                <span className={`font-mono text-[11px] font-semibold ${ownTheme.textClass}`}>
                  · {site.ownership}
                </span>
              </div>
              <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                {site.lat.toFixed(4)}, {site.lng.toFixed(4)}
              </span>
            </div>
            <p className="mt-1.5 text-xs font-medium text-slate-900">
              {site.location}
            </p>
            <p className="mt-1 text-[11px] text-slate-600">
              {site.zone}, {site.state} · {site.totalSqFt} Sq Ft · {site.status}
            </p>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onInspectSite(site);
              }}
              className="mt-2.5 text-xs font-semibold text-blue-700 hover:text-blue-800"
            >
              View Site Photos
            </button>
          </div>
          );
        })}
      </div>
    </div>
  );
};

interface InventoryMapViewProps {
  apiKey: string;
  sites: InventorySite[];
  onInspectSite: (site: InventorySite) => void;
}

export const InventoryMapView: React.FC<InventoryMapViewProps> = ({
  apiKey,
  sites,
  onInspectSite,
}) => {
  const [selectedSite, setSelectedSite] = useState<InventorySite | null>(
    sites[0] || null
  );

  const handleSelect = (site: InventorySite) => {
    setSelectedSite((prev) => (prev?.id === site.id ? null : site));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="font-semibold text-slate-900">
            Ownership Color Pins:
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-sky-900">
            <span className="h-3 w-3 rounded-sm border border-sky-400 bg-sky-200" />
            BNAS — Light Blue ({sites.filter((s) => (s.ownership || '').toUpperCase().startsWith('BNAS')).length})
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-900">
            <span className="h-3 w-3 rounded-sm border border-emerald-400 bg-emerald-200" />
            BEST — Light Green ({sites.filter((s) => (s.ownership || '').toUpperCase().startsWith('BEST')).length})
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-rose-900">
            <span className="h-3 w-3 rounded-sm border border-rose-400 bg-rose-200" />
            HIRED — Light Red ({sites.filter((s) => (s.ownership || '').toUpperCase().startsWith('HIRED')).length})
          </span>
        </div>
        <span className="font-mono text-[11px] text-slate-500">
          Click any marker to view Lat/Long, dimensions & 5 photo slots
        </span>
      </div>

      {apiKey ? (
        <APIProvider apiKey={apiKey} libraries={['marker']} language="en" region="IN">
          <GoogleMapInner
            sites={sites}
            selectedSite={selectedSite}
            onSelectSite={handleSelect}
            onInspectSite={onInspectSite}
          />
        </APIProvider>
      ) : (
        <CoordinateGridFallback
          sites={sites}
          selectedSite={selectedSite}
          onSelectSite={handleSelect}
          onInspectSite={onInspectSite}
          notice="Google Maps API key is not configured in environment yet. Showing interactive Lat/Long site coordinate pins."
        />
      )}
    </div>
  );
};
