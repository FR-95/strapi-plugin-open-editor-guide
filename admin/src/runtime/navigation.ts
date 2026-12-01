/** Admin path where a tour of a content type runs: the create view, else the list or the single type. */
export const editViewPath = (
  contentType: string,
  kind: 'collectionType' | 'singleType' | undefined,
  canCreate = true
) => {
  if (kind === 'singleType') {
    return `/content-manager/single-types/${contentType}`;
  }
  const list = `/content-manager/collection-types/${contentType}`;
  return canCreate ? `${list}/create` : list;
};
