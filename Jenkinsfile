pipeline {
  agent {
    kubernetes {
      yaml '''
apiVersion: v1
kind: Pod
spec:
  containers:
  - name: kaniko
    image: gcr.io/kaniko-project/executor:debug
    imagePullPolicy: IfNotPresent
    command: ["sleep"]
    args: ["99d"]
  - name: kubectl
    image: alpine/k8s:1.31.2
    imagePullPolicy: IfNotPresent
    command: ["sleep"]
    args: ["99d"]
'''
    }
  }

  options {
    disableConcurrentBuilds()
    skipDefaultCheckout()
  }

  parameters {
    string(name: 'KUBE_NAMESPACE', defaultValue: 'project-manager', description: 'Kubernetes namespace')
    string(name: 'REGISTRY', defaultValue: 'ghcr.io', description: 'Container registry host')
    string(name: 'IMAGE_OWNER', defaultValue: 'Vrylyth', description: 'Registry owner / org')
    string(name: 'DEPLOY_REPO', defaultValue: 'https://github.com/Vrylyth/Deploy.git', description: 'Git URL for Kubernetes manifests (must NOT be a second SCM repo on this job)')
    string(name: 'DEPLOY_BRANCH', defaultValue: 'main', description: 'Branch of the deploy repo')
    string(name: 'DEPLOY_DIR', defaultValue: 'deploy-repo', description: 'Workspace dir for deploy checkout')
    string(name: 'K8S_DIR', defaultValue: 'project-manager/k8s', description: 'Path to manifests inside deploy repo')
    string(name: 'GHCR_CREDENTIALS_ID', defaultValue: 'ghcr-credentials', description: 'Jenkins username/password credential for GHCR')
    string(name: 'KUBECONFIG_CREDENTIALS_ID', defaultValue: 'kubeconfig', description: 'Jenkins secret file credential for kubeconfig')
    string(name: 'SECRETS_CREDENTIALS_ID', defaultValue: 'project-manager-secrets', description: 'Jenkins secret file credential for K8s secrets YAML')
  }

  environment {
    BACKEND_IMAGE  = "${params.REGISTRY}/${params.IMAGE_OWNER}/project-manager-backend"
    FRONTEND_IMAGE = "${params.REGISTRY}/${params.IMAGE_OWNER}/project-manager-frontend"
  }

  stages {
    stage('Checkout') {
      steps {
        script {
          // Job SCM must be Project-Manager only (Jenkinsfile lives here).
          // Deploy is checked out separately using DEPLOY_REPO + the same Git credentials.
          def credsId = scm.userRemoteConfigs[0].credentialsId

          checkout scm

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

    stage('Build & push images') {
      steps {
        container('kaniko') {
          withCredentials([usernamePassword(
            credentialsId: params.GHCR_CREDENTIALS_ID,
            usernameVariable: 'REG_USER',
            passwordVariable: 'REG_PASS'
          )]) {
            script {
              def tag = env.GIT_COMMIT.take(7)
              sh """
                mkdir -p /kaniko/.docker
                AUTH=\$(printf '%s:%s' "\$REG_USER" "\$REG_PASS" | base64 | tr -d '\\n')
                printf '{"auths":{"%s":{"auth":"%s"}}}\\n' '${params.REGISTRY}' "\$AUTH" > /kaniko/.docker/config.json

                /kaniko/executor \\
                  --context=\${WORKSPACE}/backend \\
                  --dockerfile=Dockerfile \\
                  --destination=${BACKEND_IMAGE}:${tag} \\
                  --destination=${BACKEND_IMAGE}:latest

                /kaniko/executor \\
                  --context=\${WORKSPACE}/frontend \\
                  --dockerfile=Dockerfile \\
                  --destination=${FRONTEND_IMAGE}:${tag} \\
                  --destination=${FRONTEND_IMAGE}:latest
              """
            }
          }
        }
      }
    }

    stage('Deploy to Kubernetes') {
      steps {
        container('kubectl') {
          withCredentials([
            file(credentialsId: params.KUBECONFIG_CREDENTIALS_ID, variable: 'KUBECONFIG'),
            file(credentialsId: params.SECRETS_CREDENTIALS_ID, variable: 'SECRETS_FILE')
          ]) {
            script {
              def tag = env.GIT_COMMIT.take(7)
              sh """
                set -e
                test -d "${params.DEPLOY_DIR}/${params.K8S_DIR}"
                test -f "\$SECRETS_FILE"

                kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/namespace.yaml
                kubectl apply -f "\$SECRETS_FILE"
                kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/configmap.yaml
                kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/postgres.yaml
                kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/rustfs.yaml
                kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/backend.yaml
                kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/frontend.yaml
                kubectl apply -f ${params.DEPLOY_DIR}/${params.K8S_DIR}/ingress.yaml

                kubectl -n ${params.KUBE_NAMESPACE} set image deployment/backend \\
                  backend=${BACKEND_IMAGE}:${tag}
                kubectl -n ${params.KUBE_NAMESPACE} set image deployment/frontend \\
                  frontend=${FRONTEND_IMAGE}:${tag}

                kubectl -n ${params.KUBE_NAMESPACE} rollout status deployment/backend --timeout=180s
                kubectl -n ${params.KUBE_NAMESPACE} rollout status deployment/frontend --timeout=180s
              """
            }
          }
        }
      }
    }
  }
}
