import { Text } from "@nextui-org/react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Breadcrumbs, Crumb, CrumbLink } from "../breadcrumb/breadcrumb.styled";
import { HouseIcon } from "../icons/breadcrumb/house-icon";
import { Flex } from "../styles/flex";
import { ErrorBoundary } from "../common/error-boundary";
import {
  getVideoProviders,
  updateVideoProvider,
  VideoProviderPatch,
  VideoProviderRow,
  VideoProvidersResponse,
} from "../../services/videoProviders";

const QUERY_KEY = ["video-providers"];

const fmt = (n: number) => n.toLocaleString("en-US");

/** Usage bar: green, amber near the switch point, red at it. */
function UsageBar({ row, safety }: { row: VideoProviderRow; safety: number }) {
  if (row.monthlyLimitMinutes === null) {
    return <span className="text-xs text-gray-500">No limit</span>;
  }
  const pct = row.percentUsed ?? 0;
  const color = pct >= safety ? "bg-red-500" : pct >= safety * 0.75 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="min-w-[160px]">
      <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
        <div className={`h-full ${color}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      <div className="mt-1 text-xs text-gray-600">
        {fmt(row.usedMinutes)} used + {fmt(row.reservedMinutes)} booked of {fmt(row.monthlyLimitMinutes)} min ({pct}%)
      </div>
    </div>
  );
}

/** A number field that saves when it loses focus; empty = no limit. */
function LimitField({
  value,
  onSave,
  disabled,
}: {
  value: number | null;
  onSave: (v: number) => void;
  disabled?: boolean;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => setText(value === null ? "" : String(value)), [value]);
  return (
    <input
      type="number"
      min={0}
      inputMode="numeric"
      placeholder="No limit"
      value={text}
      disabled={disabled}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const next = text.trim() === "" ? -1 : Math.max(0, Math.floor(Number(text)));
        const current = value === null ? -1 : value;
        if (!Number.isNaN(next) && next !== current) onSave(next);
      }}
      className="w-28 rounded-lg border border-gray-300 px-2 py-1 text-sm"
    />
  );
}

function ProvidersTable() {
  const queryClient = useQueryClient();
  const { data, isPending, isError } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: getVideoProviders,
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  // The server answers with the updated row: patch it into the cached list,
  // so the table never blanks while saving.
  const save = useMutation({
    mutationFn: ({ key, patch }: { key: string; patch: VideoProviderPatch }) =>
      updateVideoProvider(key, patch),
    onSuccess: (row) => {
      queryClient.setQueryData<VideoProvidersResponse>(QUERY_KEY, (old) =>
        old
          ? {
              ...old,
              providers: old.providers
                .map((p) => (p.key === row.key ? row : p))
                .sort((a, b) => a.order - b.order),
            }
          : old,
      );
    },
  });

  if (isPending) return <Text>Loading…</Text>;
  if (isError || !data) return <Text color="error">Could not load the video services.</Text>;

  const rows = data.providers;
  const move = (i: number, dir: -1 | 1) => {
    const other = rows[i + dir];
    if (!other) return;
    save.mutate({ key: rows[i].key, patch: { order: other.order } });
    save.mutate({ key: other.key, patch: { order: rows[i].order } });
  };

  return (
    <div className="w-full space-y-3">
      <p className="text-sm text-gray-600">
        Each class uses the first service in this list that is on, has its keys, fits the class and stays under{" "}
        <b>{data.safetyPercent}%</b> of its free monthly minutes. When a service gets close, new classes move to the
        next one automatically, so nothing is billed. Minutes reset on the 1st of each month.
      </p>
      <div className="w-full overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-2">Order</th>
              <th className="px-3 py-2">Service</th>
              <th className="px-3 py-2">On</th>
              <th className="px-3 py-2">Free minutes / month</th>
              <th className="px-3 py-2">This month</th>
              <th className="px-3 py-2">Max people per class</th>
              <th className="px-3 py-2">In class now</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.key} className="border-t border-gray-100 align-top">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Move ${row.label} up`}
                      disabled={i === 0 || save.isPending}
                      onClick={() => move(i, -1)}
                      className="rounded border px-1.5 text-xs disabled:opacity-30"
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${row.label} down`}
                      disabled={i === rows.length - 1 || save.isPending}
                      onClick={() => move(i, 1)}
                      className="rounded border px-1.5 text-xs disabled:opacity-30"
                    >
                      ▼
                    </button>
                  </div>
                </td>
                <td className="px-3 py-2">
                  <div className="font-semibold">{row.label}</div>
                  {row.configured ? (
                    <span className="text-xs text-emerald-600">Ready</span>
                  ) : (
                    <span className="text-xs text-amber-600">Keys missing in backend .env</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <label className="inline-flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={row.enabled}
                      disabled={save.isPending}
                      onChange={(e) => save.mutate({ key: row.key, patch: { enabled: e.target.checked } })}
                    />
                    <span className="text-xs">{row.enabled ? "On" : "Off"}</span>
                  </label>
                </td>
                <td className="px-3 py-2">
                  <LimitField
                    value={row.monthlyLimitMinutes}
                    disabled={save.isPending}
                    onSave={(v) => save.mutate({ key: row.key, patch: { monthlyLimitMinutes: v } })}
                  />
                </td>
                <td className="px-3 py-2">
                  <UsageBar row={row} safety={data.safetyPercent} />
                </td>
                <td className="px-3 py-2">
                  <LimitField
                    value={row.maxParticipants}
                    disabled={save.isPending}
                    onSave={(v) => v >= 2 && save.mutate({ key: row.key, patch: { maxParticipants: v } })}
                  />
                </td>
                <td className="px-3 py-2 text-xs text-gray-600">
                  {row.activeParticipants}
                  {row.maxConcurrentParticipants !== null && ` / ${row.maxConcurrentParticipants}`} people
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {save.isError && <Text color="error">Could not save the change. Try again.</Text>}
    </div>
  );
}

export const VideoServices = () => {
  return (
    <Flex
      css={{
        mt: "$5",
        px: "$6",
        "@sm": {
          mt: "$10",
          px: "$16",
        },
      }}
      justify={"center"}
      direction={"column"}
    >
      <Flex justify="between" align="center" wrap="wrap" css={{ width: "100%", mb: "$5" }}>
        <Text h3 css={{ margin: 0 }}>Class Video Services</Text>
        <Breadcrumbs>
          <Crumb>
            <HouseIcon />
            <Link href={"/"} legacyBehavior>
              <CrumbLink href="#">Home</CrumbLink>
            </Link>
            <Text>/</Text>
          </Crumb>
          <Crumb>
            <CrumbLink href="#">Video Services</CrumbLink>
          </Crumb>
        </Breadcrumbs>
      </Flex>
      <ErrorBoundary>
        <ProvidersTable />
      </ErrorBoundary>
    </Flex>
  );
};
