"use client";

import { msg } from "@lingui/core/macro";
import { Button, EmptyState, Group, Pagination, Table } from "@mantine/core";
import { PageHeader, Panel } from "@radio-aktywne/ui";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { omitBy } from "es-toolkit/object";
import { isUndefined } from "es-toolkit/predicate";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TbUpload } from "react-icons/tb";
import { useDeepCompareMemo } from "use-deep-compare";

import type { ListPrerecordingsWidgetInput } from "./types";

import { LoadingWidget } from "../../../../common/core/components/generic/loading-widget";
import { dayjs } from "../../../../common/dates/vars/dayjs";
import { createUrl } from "../../../../common/generic/lib/create-url";
import { isOrpcDefinedError } from "../../../../common/orpc/lib/is-orpc-defined-error";
import { useLocalization } from "../../../../isomorphic/localization/hooks/use-localization";
import { useNotifications } from "../../../../isomorphic/notifications/hooks/use-notifications";
import { LocalizedLink } from "../../../../isomorphic/routing/components/localized-link";
import { useDelocalizedPathname } from "../../../../isomorphic/routing/hooks/use-delocalized-pathname";
import { useLocalizedRouter } from "../../../../isomorphic/routing/hooks/use-localized-router";
import { orpcClientSideQueryClient } from "../../../orpc/vars/clients";
import { PrerecordingItem } from "./components/prerecording-item";
import { RangeFilter } from "./components/range-filter";
import { ShowFilter } from "./components/show-filter";
import { constants } from "./constants";

export function ListPrerecordingsWidget({
  from,
  page,
  show,
  to,
}: ListPrerecordingsWidgetInput) {
  const [now] = useState(() => dayjs());

  const { router } = useLocalizedRouter();
  const { pathname: path } = useDelocalizedPathname();

  const { localization } = useLocalization();
  const { notifications } = useNotifications();

  const listShowPrerecordingsInput = useMemo(
    () => ({
      after: (from ? dayjs(from).startOf("day") : now)
        .utc()
        .format("YYYY-MM-DDTHH:mm:ss"),
      before: to
        ? dayjs(to).endOf("day").utc().format("YYYY-MM-DDTHH:mm:ss")
        : undefined,
      limit: constants.limit,
      offset: (page - 1) * constants.limit,
      order: "asc" as const,
      show: show,
    }),
    [from, now, page, show, to],
  );

  const listShowPrerecordingsQuery = useQuery(
    orpcClientSideQueryClient.core.composites.listShowPrerecordings.queryOptions(
      {
        input: listShowPrerecordingsInput,
        placeholderData: keepPreviousData,
      },
    ),
  );

  const prerecordingsDeleteMutation = useMutation(
    orpcClientSideQueryClient.core.prerecordings.delete.mutationOptions({
      meta: {
        awaits: [
          orpcClientSideQueryClient.core.composites.listShowPrerecordings.key({
            input: listShowPrerecordingsInput,
          }),
        ],
      },
    }),
  );

  const count = listShowPrerecordingsQuery.data?.count;
  const results = listShowPrerecordingsQuery.data?.results;
  const pages =
    count === undefined
      ? undefined
      : Math.max(1, Math.ceil(count / constants.limit));

  const navigate = useCallback(
    (from?: string, show?: string, to?: string, page?: number) => {
      router.push(
        createUrl({
          path: path,
          query: omitBy(
            { from: from, page: page, show: show, to: to },
            isUndefined,
          ),
        }).url,
      );
    },
    [path, router],
  );

  useEffect(() => {
    if (pages !== undefined && page > pages)
      navigate(from, show ?? undefined, to, pages);
  }, [from, navigate, page, pages, show, to]);

  const handlePageChange = useCallback(
    (page: number) => {
      navigate(from, show ?? undefined, to, page);
    },
    [from, navigate, show, to],
  );

  const handleShowChange = useCallback(
    (show: null | string) => {
      navigate(from, show ?? undefined, to);
    },
    [from, navigate, to],
  );

  const handleRangeChange = useCallback(
    (range: [string, string] | null) => {
      navigate(range?.[0], show ?? undefined, range?.[1]);
    },
    [navigate, show],
  );

  const handleDelete = useCallback(
    async (event: string, start: string) => {
      try {
        await prerecordingsDeleteMutation.mutateAsync({
          event: event,
          start: start,
        });
      } catch (error) {
        if (isOrpcDefinedError(error) && error.code === "NOT_FOUND") {
          notifications.warning({
            message: msg({ message: "Prerecording already deleted" }),
          });
          return;
        }

        notifications.error({
          message: msg({ message: "An unexpected error occurred" }),
        });
        throw error;
      }

      notifications.success({
        message: msg({ message: "Prerecording deleted" }),
      });
    },
    [
      notifications.error,
      notifications.success,
      notifications.warning,
      prerecordingsDeleteMutation.mutateAsync,
    ],
  );

  const deleteHandlers = useDeepCompareMemo(
    () =>
      results?.map(
        (result) => async () =>
          await handleDelete(result.event.id, result.prerecording.start),
      ),
    [results, handleDelete],
  );

  return (
    <>
      <PageHeader
        actions={
          <Button
            color="ra-blue"
            component={LocalizedLink}
            href={
              createUrl({
                path: "/upload",
                query: show ? { show: show } : undefined,
              }).url
            }
            leftSection={<TbUpload />}
          >
            {localization.localize(msg({ message: "Upload prerecording" }))}
          </Button>
        }
        title={localization.localize(msg({ message: "Prerecordings" }))}
      />
      <Panel
        color="ra-blue"
        footer={
          pages !== undefined &&
          pages > 1 && (
            <Group justify="center">
              <Pagination
                onChange={handlePageChange}
                total={pages}
                value={page}
              />
            </Group>
          )
        }
        title={
          count === undefined
            ? localization.localize(msg({ message: "Upcoming prerecordings" }))
            : localization.localize(
                msg({ message: `Upcoming prerecordings · ${count}` }),
              )
        }
        tools={
          <>
            <ShowFilter onShowChange={handleShowChange} show={show} />
            <RangeFilter
              defaultRange={from && to ? [from, to] : null}
              onRangeChange={handleRangeChange}
            />
          </>
        }
      >
        {count === undefined || results === undefined ? (
          <LoadingWidget color="ra-blue" />
        ) : count === 0 ? (
          <EmptyState
            description={
              show || from || to
                ? localization.localize(
                    msg({ message: "No prerecordings match the filters" }),
                  )
                : undefined
            }
            title={localization.localize(msg({ message: "No prerecordings" }))}
          />
        ) : (
          <Table>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>
                  {localization.localize(msg({ message: "Show" }))}
                </Table.Th>
                <Table.Th>
                  {localization.localize(msg({ message: "Date" }))}
                </Table.Th>
                <Table.Th>
                  {localization.localize(msg({ message: "Size" }))}
                </Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {results.map((result, index) => (
                <PrerecordingItem
                  event={result.event}
                  key={`${result.event.id}-${result.prerecording.start}`}
                  onDelete={deleteHandlers?.[index]}
                  prerecording={result.prerecording}
                />
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
