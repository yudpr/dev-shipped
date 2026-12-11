"use client";

import * as z from "zod";
import { useEffect, useState } from "react";
import { useAuth, useOrganizationList } from "@clerk/nextjs";
import {
  useForm,
  Controller,
  UseFormReturn,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod"
import { 
  Field,
  FieldGroup,
  FieldLabel,
  FieldError,
  FieldDescription
} from "../ui/field";
import { Input } from "../ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupText,
  InputGroupTextarea
} from "../ui/input-group";
import { Button } from "../ui/button";
import { Sparkle } from "lucide-react";
import ProjectTagsCombobox from "../atoms/project-tags-combobox";
import { addProjectAction, type SyncWorkspaceData } from "@/lib/projects/project-actions";
import { Spinner } from "../ui/spinner";
import { toast } from "../ui/toast";
import { formSchema } from "./project-submit-form.schema";
import ProjectSlugInput from "../atoms/project-slug-input";
import { useRouter } from "next/navigation";

const formSchemaObj = formSchema.shape

const formFieldKeys = Object.keys(formSchemaObj) as Array<keyof typeof formSchemaObj>

type FormFieldKeysType = typeof formFieldKeys[number]

interface BaseFieldContentType {
  label: string,
  required?: boolean,
  placeholder?: string
  helper?: string
}

interface TextInputType extends
  BaseFieldContentType {
    type: "input",
  }

interface TextareaInputType extends
  BaseFieldContentType {
    type: "textarea",
    rows: number
  }

interface ComboboxInputType extends
  BaseFieldContentType {
    type: "combobox",
    options: string[],
  }

interface SlugInputType extends
  BaseFieldContentType {
    type: "slug",
  }

type FormFieldContentType = {
  [K in FormFieldKeysType]:  
    & { id: K, name: K } 
    & (
        | TextInputType 
        | TextareaInputType 
        | ComboboxInputType
        | SlugInputType
      )
}

const formFieldContents: FormFieldContentType = {
  name: {
    id: "name",
    name: "name",
    label: "Project Name",
    required: true,
    placeholder: "My Awesome Project",
    type: "input"
  },
  slug: {
    id: "slug",
    name: "slug",
    label: "Slug",
    required: true,
    placeholder: "my-awesome-project",
    type: "slug"
  },
  tagline: {
    id: "tagline",
    name: "tagline",
    label: "Tagline",
    required: true,
    placeholder: "A brief, catchy description",
    type: "textarea",
    rows: 3
  },
  description: {
    id: "description",
    name: "description",
    label: "Description",
    required: true,
    placeholder: "A detailed description of your project",
    type: "textarea",
    rows: 10
  },
  websiteUrl: {
    id: "websiteUrl",
    name: "websiteUrl",
    label: "Website URL",
    required: true,
    placeholder: "https://your-project.com",
    type: "input",
    helper: "Enter your project's website URL"
  },
  tags: {
    id: "tags",
    name: "tags",
    label: "Tags",
    required: true,
    placeholder: "Select one or more tags",
    type: "combobox",
    helper: "Select the available tags from selection or create and select your own tags",
    options: ["AI", "SaaS", "Productivity"],
  }
}

export type ProjectSubmitFormData = z.infer<typeof formSchema>

export default function ProjectSubmitForm() {
  const form = useForm<ProjectSubmitFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      slug: "",
      tagline: "",
      description: "",
      websiteUrl: "",
      tags: []
    }
  })
  const router = useRouter()
  const { orgId: activeOrgId } = useAuth()
  const { isLoaded, userMemberships } = useOrganizationList({
    userMemberships: { infinite: true }
  })
  const memberships = userMemberships.data ?? []
  const [ organizationId, setOrganizationId ] = useState(activeOrgId ?? "")

  useEffect(() => {
    if (organizationId) return
    const firstOrganization = memberships[0]?.organization.id
    if (firstOrganization) setOrganizationId(firstOrganization)
  }, [memberships, organizationId])

  async function onSubmit(data: ProjectSubmitFormData) {
    let sync: SyncWorkspaceData | null = null

    if (isLoaded && memberships.length > 0 && !organizationId) {
      toast.add({
        type: "error",
        description: "Select an organization for this project."
      })
      return
    }

    try {
      const result = await addProjectAction(data, organizationId || null)

      if (!result.success) {
        toast.add({
          type: "error",
          description: result.error
        })  
        return
      }
      
      if (result.data?.sync?.shouldSyncWorkspace) {
        sync = {
          shouldSyncWorkspace: result.data.sync.shouldSyncWorkspace,
          newOrgId: result.data.sync.newOrgId
        }
      }
    } catch (error) {
      console.error(error)
      
      toast.add({
        type: "error",
        description: "Network error. Please check your connection, then try again."
      })
      return
    }

    toast.add({
      type: "success",
      description: "Project submitted successfully. Your project will be reviewed shortly."
    })
    
    if (sync?.shouldSyncWorkspace) {
      router.replace('/sync-workspace?orgId=' + sync.newOrgId)
    } else {
      router.replace('/')
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <form onSubmit={form.handleSubmit(onSubmit)} id="project-submit-form" className="mb-5">
        <FieldGroup>
          { isLoaded && memberships.length > 0 && (
            <Field>
              <FieldLabel htmlFor="organizationId">Organization</FieldLabel>
              <select
                id="organizationId"
                value={organizationId}
                onChange={(event) => setOrganizationId(event.target.value)}
                className="h-8 w-full rounded-lg border border-input bg-background px-2.5 py-1 text-base text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
              >
                {memberships.map(membership => (
                  <option key={membership.organization.id} value={membership.organization.id}>
                    {membership.organization.name}
                  </option>
                ))}
              </select>
              <FieldDescription>
                This project will be published under the selected organization.
              </FieldDescription>
            </Field>
          ) }
          { isLoaded && memberships.length === 0 && (
            <FieldDescription>
              You don't belong to an organization yet. One will be created for you when you submit.
            </FieldDescription>
          ) }
          {
            formFieldKeys.map((k, index) => (
              <InputField key={index} form={form} content={formFieldContents[k]} />
            ))
          }
        </FieldGroup>
      </form>
      <Field>
        <Button type="submit" form="project-submit-form" size="lg" disabled={form.formState.isSubmitting}>
          {
            form.formState.isSubmitting
              ? <>
                  <Spinner className="size-4" data-icon="inline-start" />
                  Submitting
                </>
              : <>
                  <Sparkle className="size-4" data-icon="inline-start" />
                  Submit Project        
                </>
          }
        </Button>
      </Field>
    </div>
  )
}

interface InputFieldType {
  form: UseFormReturn<ProjectSubmitFormData>,
  content: FormFieldContentType[keyof FormFieldContentType]
}

function InputField({
  form,
  content: {  
    id, 
    name, 
    label, 
    helper, 
    required, 
    placeholder 
  },
  content
}: InputFieldType) {
  return (
    <Controller
      control={form.control}
      name={name}
      render={({field, fieldState}) => {
        let children

        switch (content.type) {
          case "input":
            children = (
              <Input
                {...field}
                id={id}
                aria-invalid={fieldState.invalid}
                placeholder={placeholder}
                required={required}
                autoComplete="off"
              />
            )
            break;
          case "textarea":
            const { rows } = content
            const maxLength = (formSchemaObj[name] as z.ZodString).maxLength || 0
            
            children = (
              <InputGroup>
                <InputGroupTextarea
                  {...field}
                  id={id}
                  aria-invalid={fieldState.invalid}
                  placeholder={placeholder}
                  required={required}
                  className="min-h-0 h-auto field-sizing-fixed"
                  rows={rows}
                />
                <InputGroupAddon align="block-end">
                  <InputGroupText>
                    {field.value.length}/{maxLength} characters
                  </InputGroupText>
                </InputGroupAddon>
              </InputGroup>
            )
            break;
          case "combobox":
            const { options } = content
            children = (
              <ProjectTagsCombobox 
                options={options}
                placeholder={placeholder} 
                required
                onValueChange={field.onChange}
              />
            )
            break;
          case "slug": 
            children = (
              <ProjectSlugInput 
                {...field}
                id={id}
                aria-invalid={fieldState.invalid}
                placeholder={placeholder}
                required={required}
                formReactHook={form}
              />
            )
            break;
          default:
            break;
        }

        return (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor={id}>{label}</FieldLabel>
            { children }
            { helper && <FieldDescription>{helper}</FieldDescription>}
            { fieldState.invalid && <FieldError errors={[fieldState.error]}/>}
          </Field>
        )
      }}
    />
  )
}
