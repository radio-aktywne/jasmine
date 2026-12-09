"use client";

import { msg } from "@lingui/core/macro";
import { PageHeader } from "@radio-aktywne/ui";
import { matchQuery, useQueryClient } from "@tanstack/react-query";
import { Suspense, useCallback, useState } from "react";

import type { UploadPrerecordingWidgetInput } from "./types";

import { LoadingWidget } from "../../../../common/core/components/generic/loading-widget";
import { dayjs } from "../../../../common/dates/vars/dayjs";
import { createUrl } from "../../../../common/generic/lib/create-url";
import { useLocalization } from "../../../../isomorphic/localization/hooks/use-localization";
import { useNotifications } from "../../../../isomorphic/notifications/hooks/use-notifications";
import { useLocalizedRouter } from "../../../../isomorphic/routing/hooks/use-localized-router";
import { orpcClientSideQueryClient } from "../../../orpc/vars/clients";
import {
  UploadPrerecordingForm,
  type UploadPrerecordingFormSubmitInput,
} from "./components/upload-prerecording-form";

export function UploadPrerecordingWidget({
  show,
}: UploadPrerecordingWidgetInput) {
  const [uploading, setUploading] = useState(false);

  const { router } = useLocalizedRouter();
  const queryClient = useQueryClient();

  const { localization } = useLocalization();
  const { notifications } = useNotifications();

  const [now] = useState(() => dayjs().locale(localization.locale).local());

  const handleShowChange = useCallback(
    (value: null | string) => {
      router.push(
        createUrl({
          path: "/upload",
          query: value ? { show: value } : undefined,
        }).url,
      );
    },
    [router],
  );

  const handleCancel = useCallback(() => {
    router.push(
      createUrl({
        path: "/",
        query: show ? { show: show } : undefined,
      }).url,
    );
  }, [router, show]);

  const handleUpload = useCallback(
    async ({ values }: UploadPrerecordingFormSubmitInput) => {
      if (uploading) return;

      const { file, instance } = values;

      if (!file) {
        notifications.error({ message: msg({ message: "Invalid input" }) });
        return { errors: { file: msg({ message: "File is required" }) } };
      }

      if (!instance) {
        notifications.error({ message: msg({ message: "Invalid input" }) });
        return {
          errors: { instance: msg({ message: "Instance is required" }) },
        };
      }

      const [event, start] = instance.split("/") as [string, string];

      setUploading(true);

      try {
        const uploadResponse = await fetch(
          `/api/prerecordings/${event}/${start}`,
          { body: file, method: "PUT" },
        );

        if (!uploadResponse.ok) {
          if (uploadResponse.status === 400) {
            notifications.error({ message: msg({ message: "Invalid input" }) });
            return { errors: { file: msg({ message: "Invalid file" }) } };
          }

          notifications.error({
            message: msg({ message: "An unexpected error occurred" }),
          });
          return;
        }

        void queryClient.invalidateQueries({
          predicate: (query) =>
            matchQuery(
              {
                queryKey:
                  orpcClientSideQueryClient.core.composites.listShowPrerecordings.key(),
              },
              query,
            ) ||
            matchQuery(
              {
                queryKey:
                  orpcClientSideQueryClient.core.prerecordings.list.key(),
              },
              query,
            ),
        });

        notifications.success({
          message: msg({ message: "Prerecording uploaded" }),
        });

        router.push(
          createUrl({
            path: "/",
            query: show ? { show: show } : undefined,
          }).url,
        );

        return { values: { file: file, instance: instance } };
      } catch (error) {
        notifications.error({
          message: msg({ message: "An unexpected error occurred" }),
        });

        throw error;
      } finally {
        setUploading(false);
      }
    },
    [
      notifications.error,
      notifications.success,
      queryClient,
      router,
      show,
      uploading,
    ],
  );

  const handleError = useCallback(() => {
    notifications.error({ message: msg({ message: "Invalid input" }) });
  }, [notifications.error]);

  return (
    <>
      <PageHeader
        title={localization.localize(msg({ message: "Upload prerecording" }))}
      />
      <Suspense fallback={<LoadingWidget color="ra-blue" />}>
        <UploadPrerecordingForm
          now={now}
          onCancel={handleCancel}
          onError={handleError}
          onShowChange={handleShowChange}
          onSubmit={handleUpload}
          show={show}
        />
      </Suspense>
    </>
  );
}
