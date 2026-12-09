import type { SetNonNullableDeep } from "type-fest";

import { msg } from "@lingui/core/macro";
import {
  Button,
  Container,
  FileInput,
  Group,
  Select,
  Stack,
} from "@mantine/core";
import { Panel } from "@radio-aktywne/ui";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

import type { UploadPrerecordingFormInput } from "./types";

import { formatRange } from "../../../../../../common/dates/lib/format-range";
import { dayjs } from "../../../../../../common/dates/vars/dayjs";
import { useForm } from "../../../../../../isomorphic/core/hooks/use-form";
import { useLocalization } from "../../../../../../isomorphic/localization/hooks/use-localization";
import { orpcClientSideQueryClient } from "../../../../../orpc/vars/clients";
import { ShowFilter } from "./components/show-filter";
import { constants } from "./constants";
import { Schemas } from "./schemas";

export function UploadPrerecordingForm({
  initialValues,
  now,
  onCancel,
  onError,
  onShowChange,
  onSubmit,
  show,
}: UploadPrerecordingFormInput) {
  const { localization } = useLocalization();

  const instancesListInput = useMemo(
    () => ({
      end: now.add(1, "month").utc().format("YYYY-MM-DDTHH:mm:ss[Z]"),
      include: { event: true },
      limit: null,
      where: {
        event: { is: { showId: show ?? null, type: "prerecorded" as const } },
      },
    }),
    [now, show],
  );

  const instancesListQuery = useSuspenseQuery(
    orpcClientSideQueryClient.core.instances.list.queryOptions({
      input: instancesListInput,
    }),
  );

  const { form, handleFormSubmit, submitting } = useForm({
    initialValues: initialValues,
    inputSchema: Schemas.Input,
    onError: onError,
    onSubmit: onSubmit,
    outputSchema: Schemas.Output,
  });

  const instances = instancesListQuery.data.instances as SetNonNullableDeep<
    typeof instancesListQuery.data.instances,
    "0.event"
  >;

  const handleShowChange = useCallback(
    (value: null | string) => {
      form.setFieldValue("instance", null);
      onShowChange?.(value);
    },
    [form.setFieldValue, onShowChange],
  );

  return (
    <Panel
      color="ra-blue"
      component="form"
      footer={
        <Group justify="flex-end">
          <Button disabled={submitting} onClick={onCancel} variant="outline">
            {localization.localize(msg({ message: "Cancel" }))}
          </Button>
          <Button loading={submitting} type="submit">
            {localization.localize(msg({ message: "Upload" }))}
          </Button>
        </Group>
      }
      onSubmit={handleFormSubmit}
      title={localization.localize(
        msg({ message: "Prerecording to broadcast" }),
      )}
    >
      <Container my="auto" py="md" size="xs" w="100%">
        <Stack>
          <ShowFilter onShowChange={handleShowChange} show={show} />
          <Select
            data={instances.map((instance) => {
              const start = dayjs
                .tz(instance.start, instance.event.timezone)
                .locale(localization.locale)
                .local();
              const end = start.add(dayjs.duration(instance.duration));

              return {
                label: formatRange({ end: end, start: start }).formatted,
                value: `${instance.event.id}/${instance.start}`,
              };
            })}
            key={form.key("instance")}
            label={localization.localize(msg({ message: "Instance" }))}
            placeholder={localization.localize(
              msg({ message: "Select instance" }),
            )}
            required={true}
            {...form.getInputProps("instance")}
          />
          <FileInput
            accept={constants.file.types.join(",")}
            key={form.key("file")}
            label={localization.localize(msg({ message: "File" }))}
            placeholder={localization.localize(
              msg({ message: "Select prerecording file" }),
            )}
            required={true}
            {...form.getInputProps("file")}
          />
        </Stack>
      </Container>
    </Panel>
  );
}
