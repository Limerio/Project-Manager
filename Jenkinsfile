pipeline {
  agent {
    kubernetes {
      yaml '''
apiVersion: v1
kind: Pod
spec:
  containers:
  - name: kubectl
    image: alpine/k8s:1.31.2
    imagePullPolicy: IfNotPresent
    command: ["sleep"]
    args: ["99d"]
    volumeMounts:
    - name: server-secrets
      mountPath: /root/secrets
      readOnly: true
  volumes:
  - name: server-secrets
    hostPath:
      path: /root/secrets
      type: DirectoryOrCreate
'''
    }
  }

  options {
    disableConcurrentBuilds()
    skipDefaultCheckout()
  }

  parameters {
    string(name: 'IMAGE_TAG', defaultValue: 'latest', description: 'Image tag pushed by GitHub Actions (short SHA or latest)')
    string(name: 'KUBE_NAMESPACE', defaultValue: 'project-manager', description: 'Kubernetes namespace')
    string(name: 'REGISTRY', defaultValue: 'ghcr.io', description: 'Container registry host')
    string(name: 'IMAGE_OWNER', defaultValue: 'vrylyth', description: 'Registry owner (lowercase)')
    string(name: 'DEPLOY_REPO', defaultValue: 'https://github.com/Vrylyth/Deploy.git', description: 'Git URL for Kubernetes manifests')
    string(name: 'DEPLOY_BRANCH', defaultValue: 'main', description: 'Branch of the deploy repo')
    string(name: 'DEPLOY_DIR', defaultValue: 'deploy-repo', description: 'Workspace dir for deploy checkout')
    string(name: 'K8S_DIR', defaultValue: 'project-manager/k8s', description: 'Path to manifests inside deploy repo')
    string(name: 'KUBECONFIG_CREDENTIALS_ID', defaultValue: 'kubeconfig', description: 'Jenkins secret file credential for kubeconfig')
    string(name: 'SECRETS_FILE', defaultValue: '/root/secrets/project-manager.yaml', description: 'Path to secrets YAML on the node')
  }

  environment {
    BACKEND_IMAGE  = "${params.REGISTRY}/${params.IMAGE_OWNER.toLowerCase()}/project-manager-backend"
    FRONTEND_IMAGE = "${params.REGISTRY}/${params.IMAGE_OWNER.toLowerCase()}/project-manager-frontend"
  }

  stages {
    stage('Checkout deploy manifests') {
      steps {
        script {
          def credsId = scm.userRemoteConfigs[0].credentialsId
          dir(params.DEPLOY_DIR) {
            checkout([
              $class: 'GitSCM',
              branches: [[name: "*/${params.DEPLOY_BRANCH}"]],
              userRemoteConfigs: [[
                url: params.DEPLOY_REPO,
                credentialsId: credsId
              ]]
            ])
          }
        }
      }
    }

    stage('Deploy to Kubernetes') {
      steps {
        container('kubectl') {
          withCredentials([
            file(credentialsId: params.KUBECONFIG_CREDENTIALS_ID, variable: 'KUBECONFIG')
          ]) {
            sh """
              set -e
              test -d "${params.DEPLOY_DIR}/${params.K8S_DIR}"
              test -f "${params.SECRETS_FILE}"

              kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/namespace.yaml
              kubectl apply -f "${params.SECRETS_FILE}"
              kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/configmap.yaml
              kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/postgres.yaml
              kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/rustfs.yaml
              kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/backend.yaml
              kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/frontend.yaml
              kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/ingress.yaml

              kubectl -n ${params.KUBE_NAMESPACE} set image deployment/backend \\
                backend=${BACKEND_IMAGE}:${params.IMAGE_TAG}
              kubectl -n ${params.KUBE_NAMESPACE} set image deployment/frontend \\
                frontend=${FRONTEND_IMAGE}:${params.IMAGE_TAG}

              kubectl -n ${params.KUBE_NAMESPACE} rollout status deployment/backend --timeout=180s
              kubectl -n ${params.KUBE_NAMESPACE} rollout status deployment/frontend --timeout=180s
            """
          }
        }
      }
    }
  }

  post {
    always {
      deleteDir()
    }
  }
}
