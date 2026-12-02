COPY (
  SELECT
    asset_scope,
    media_id,
    product_id,
    product_name,
    media_type,
    cloudinary_asset_id,
    cloudinary_public_id,
    media_url,
    poster_cloudinary_asset_id,
    poster_cloudinary_public_id,
    poster_url,
    is_primary,
    deleted_at,
    cleanup_pending_assets
  FROM (
    SELECT
      'product'::text AS asset_scope,
      media.id::text AS media_id,
      product.id::text AS product_id,
      product.name::text AS product_name,
      media.media_type::text AS media_type,
      media.cloudinary_asset_id::text AS cloudinary_asset_id,
      media.cloudinary_public_id::text AS cloudinary_public_id,
      media.media_url::text AS media_url,
      poster.cloudinary_asset_id::text AS poster_cloudinary_asset_id,
      poster.cloudinary_public_id::text AS poster_cloudinary_public_id,
      poster.media_url::text AS poster_url,
      assignment.is_primary::boolean AS is_primary,
      media.deleted_at::text AS deleted_at,
      media.cleanup_pending_assets::text AS cleanup_pending_assets
    FROM public.product_media AS assignment
    JOIN public.media_library AS media
      ON media.id = assignment.media_library_id
    JOIN public.products AS product
      ON product.id = assignment.product_id
    LEFT JOIN public.media_library AS poster
      ON poster.id = COALESCE(
        assignment.poster_media_library_id,
        media.poster_media_library_id
      )

    UNION ALL

    SELECT
      'library'::text,
      media.id::text,
      NULL::text,
      'Media Library'::text,
      media.media_type::text,
      media.cloudinary_asset_id::text,
      media.cloudinary_public_id::text,
      media.media_url::text,
      poster.cloudinary_asset_id::text,
      poster.cloudinary_public_id::text,
      poster.media_url::text,
      false::boolean,
      media.deleted_at::text,
      media.cleanup_pending_assets::text
    FROM public.media_library AS media
    LEFT JOIN public.media_library AS poster
      ON poster.id = media.poster_media_library_id
  ) AS inventory
  ORDER BY asset_scope, product_name, media_id
) TO STDOUT WITH CSV HEADER;
