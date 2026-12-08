import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getOnlineSetting, updateOnlineSetting } from "./api.js";

export function useGetOnlineSetting() {
  return useQuery({
    queryKey: ["settings", "online"],
    queryFn: getOnlineSetting,
  });
}

export function useUpdateOnlineSetting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["settings", "online", "update"],
    mutationFn: updateOnlineSetting,
    onSuccess: async () => {
      // Harga online dihitung dari persentase ini, jadi semua data kamera ikut segar.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["settings", "online"] }),
        queryClient.invalidateQueries({ queryKey: ["cameras"] }),
        queryClient.invalidateQueries({ queryKey: ["camera"] }),
      ]);
    },
  });
}
