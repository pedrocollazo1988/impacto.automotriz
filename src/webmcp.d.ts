import "react";

// Atributos de WebMCP declarativo: convierten un formulario en una herramienta
// que un agente de IA del navegador puede usar. React los pasa tal cual al
// HTML, pero TypeScript no los conoce.
declare module "react" {
  interface FormHTMLAttributes<T> {
    toolname?: string;
    tooldescription?: string;
    toolautosubmit?: boolean | "";
  }
  interface InputHTMLAttributes<T> {
    toolparamtitle?: string;
    toolparamdescription?: string;
  }
}
