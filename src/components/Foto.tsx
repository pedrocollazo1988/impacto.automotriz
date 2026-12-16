"use client";
import Image, { type ImageProps } from "next/image";
import cargadorImagen from "@/lib/cargador-imagen";

/**
 * next/image con URLs cortas en el srcset (ver lib/cargador-imagen.ts). Es
 * componente cliente porque el cargador es una función y no puede pasar del
 * servidor al cliente como prop. Úsalo en las páginas con muchas fotos.
 */
export default function Foto(props: Omit<ImageProps, "loader">) {
  return <Image loader={cargadorImagen} {...props} />;
}
